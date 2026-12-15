import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeAuspiciousConflicts,
  buildScheduleCuesFromAuspicious,
  calculateAllCateringScenarios,
  computeOutboundEnvelopeSummary,
  computeTwoPartySummary,
  DEFAULT_CATERING_CONFIG,
  derivePartyNames,
  detectDuplicateEnvelopeBudgetItems,
  findAuspiciousSyncDrifts,
  sortAuspiciousItems,
} from './planningLogic';
import { computeBudgetSummary } from './thaiFormat';
import {
  AuspiciousItem,
  BudgetItem,
  CeremonyItem,
  GuestItem,
  OutboundEnvelopeItem,
  ScheduleItem,
} from '../types/wedding';

function makeGuest(overrides: Partial<GuestItem>): GuestItem {
  return {
    id: 'g1',
    name: 'แขกทดสอบ',
    nickname: '',
    familyName: '',
    group: 'เพื่อน',
    side: 'รวม',
    tier: 'primary',
    phone: '',
    mailingAddress: '',
    companions: 0,
    childrenCount: 0,
    dietaryRestrictions: '',
    invitationStatus: 'not_sent',
    rsvpStatus: 'pending',
    attendingCeremonies: [],
    tableId: '',
    envelopeAmount: 0,
    giftDescription: '',
    thankYouSent: false,
    notes: '',
    ...overrides,
  };
}

function makeBudgetItem(overrides: Partial<BudgetItem>): BudgetItem {
  return {
    id: 'b1',
    category: 'สถานที่',
    title: 'ค่าสถานที่',
    estimatedAmount: 0,
    actualAmount: 0,
    paidAmount: 0,
    payer: '',
    dueDate: '',
    vendorName: '',
    notes: '',
    installments: [],
    ...overrides,
  };
}

test('Feature 1: Outbound envelopes summarize by category, status, holder and prevent budget double-counting', () => {
  const envelopes: OutboundEnvelopeItem[] = [
    {
      id: 'e1',
      recipient: 'พระสงฆ์ 9 รูป',
      category: 'ซองพระ',
      quantity: 9,
      amountPerEnvelope: 1000,
      preparer: 'คุณแม่',
      holder: 'พี่ต้น',
      ceremonyPhase: 'พิธีสงฆ์',
      status: 'prepared',
      notes: '',
    },
    {
      id: 'e2',
      recipient: 'ด่านกั้นประตูเพื่อนเจ้าสาว',
      category: 'ซองกั้นประตูเงินประตูทอง',
      quantity: 10,
      amountPerEnvelope: 200,
      preparer: 'เพื่อนสนิท',
      holder: 'พี่ต้น',
      ceremonyPhase: 'กั้นประตูเงินประตูทอง',
      status: 'handed',
      notes: '',
    },
    {
      id: 'e3',
      recipient: 'พิธีกรงานเย็น',
      category: 'ซองพิธีกร',
      quantity: 1,
      amountPerEnvelope: 5000,
      preparer: 'คู่บ่าวสาว',
      holder: 'น้องมิ้น',
      ceremonyPhase: 'งานฉลองมงคลสมรส',
      status: 'not_prepared',
      notes: '',
    },
  ];

  const envSum = computeOutboundEnvelopeSummary(envelopes);
  assert.equal(envSum.totalEnvelopesCount, 20);
  assert.equal(envSum.totalAmount, 16000);
  assert.equal(envSum.byStatus.prepared.totalAmount, 9000);
  assert.equal(envSum.byStatus.handed.totalAmount, 2000);
  assert.equal(envSum.byStatus.not_prepared.totalAmount, 5000);
  assert.equal(envSum.byHolder.length, 2);

  // Budget items include 1 normal item + 1 duplicate manual item in 'ซองและค่าตอบแทน' + 1 suspicious item in 'ดนตรี/พิธีกร'
  const budgetItems: BudgetItem[] = [
    makeBudgetItem({ id: 'b1', category: 'สถานที่', title: 'โรงแรม', estimatedAmount: 100000, actualAmount: 100000, paidAmount: 50000 }),
    makeBudgetItem({ id: 'b2', category: 'ซองและค่าตอบแทน', title: 'ซองพระ (กรอกเองเดิม)', estimatedAmount: 9000, actualAmount: 9000, paidAmount: 0 }),
    makeBudgetItem({ id: 'b3', category: 'ดนตรี/พิธีกร', title: 'ซองพิธีกรงานเย็น', estimatedAmount: 5000, actualAmount: 5000, paidAmount: 0 }),
  ];

  const dupes = detectDuplicateEnvelopeBudgetItems(envelopes, budgetItems);
  assert.equal(dupes.length, 2);
  assert.equal(dupes[0].sameCategory, true);
  assert.equal(dupes[1].sameCategory, false);

  // Total actual MUST NOT double-count b2 (9,000), only count b1(100k) + b3(5k) + envelopes(16k) = 121,000
  const budgetSummary = computeBudgetSummary(budgetItems, 200000, new Date('2026-06-01'), envelopes);
  assert.equal(budgetSummary.envelopesTotalIncluded, 16000);
  assert.equal(budgetSummary.skippedDuplicateCategoryAmount, 9000);
  assert.equal(budgetSummary.totalActual, 121000);
  assert.equal(budgetSummary.totalPaid, 52000); // 50,000 + 2,000 handed
  const envCat = budgetSummary.byCategory.find((c) => c.category === 'ซองและค่าตอบแทน');
  assert.equal(envCat?.actual, 16000);
  assert.equal(envCat?.paid, 2000);
});

test('Feature 2: Auspicious schedule sorts, detects collisions & order reversals, builds cues without overwriting, and detects time drift', () => {
  const ceremonies: CeremonyItem[] = [
    {
      id: 'c1', type: 'khan-maak', title: 'แห่ขันหมากแต่ง', enabled: true, timeStart: '07:09', timeEnd: '07:45',
      location: '', gateEnvelopeCount: 0, steps: [], itemsToPrepare: [], participants: [], sinsodItems: [], elderGifts: [], notes: '', order: 0,
    },
    {
      id: 'c2', type: 'rod-nam-sang', title: 'รดน้ำสังข์', enabled: true, timeStart: '09:09', timeEnd: '10:00',
      location: '', gateEnvelopeCount: 0, steps: [], itemsToPrepare: [], participants: [], sinsodItems: [], elderGifts: [], notes: '', order: 1,
    },
  ];

  const items: AuspiciousItem[] = [
    {
      id: 'a2', ceremonyId: 'c1', ceremonyTitle: 'แห่ขันหมากแต่ง', date: '2027-02-14',
      timeStart: '09:30', timeEnd: '10:00', kind: 'auspicious', location: 'ลานหน้าเรือน', advisor: 'อาจารย์ใหญ่', notes: '',
    },
    {
      id: 'a1', ceremonyId: 'c2', ceremonyTitle: 'รดน้ำสังข์', date: '2027-02-14',
      timeStart: '09:09', timeEnd: '09:45', kind: 'auspicious', location: 'ห้องพิธี', advisor: 'อาจารย์ใหญ่', notes: '',
    },
  ];

  const sorted = sortAuspiciousItems(items);
  assert.equal(sorted[0].id, 'a1');
  assert.equal(sorted[1].id, 'a2');

  const warnings = analyzeAuspiciousConflicts(items, ceremonies);
  assert.ok(warnings.some((w) => w.type === 'collision'));
  assert.ok(warnings.some((w) => w.type === 'order-reversal'));

  const existingSchedule: ScheduleItem[] = [
    { id: 's0', timeStart: '05:00', timeEnd: '06:30', title: 'แต่งหน้าทำผม', location: '', owner: '', notes: '', order: 0 },
  ];
  const { toAdd } = buildScheduleCuesFromAuspicious(items, existingSchedule);
  assert.equal(toAdd.length, 2);
  assert.equal(toAdd[0].sourceAuspiciousId, 'a1');
  assert.equal(toAdd[0].importedTimeStart, '09:09');

  // Simulate schedule after import, then user edits a1 timeStart to 09:19
  const afterImport: ScheduleItem[] = [
    ...existingSchedule,
    { ...toAdd[0], id: 's1' },
    { ...toAdd[1], id: 's2' },
  ];
  const editedItems = items.map((x) => (x.id === 'a1' ? { ...x, timeStart: '09:19' } : x));
  const drifts = findAuspiciousSyncDrifts(editedItems, afterImport);
  assert.equal(drifts.length, 1);
  assert.equal(drifts[0].auspiciousItem.id, 'a1');
  assert.equal(drifts[0].scheduleItem.id, 's1');
});

test('Feature 3: Catering calculator handles VAT excluded (++) and VAT included (Net) accurately across 3 guest scenarios', () => {
  const guests: GuestItem[] = [
    makeGuest({ id: 'g1', invitationStatus: 'sent', rsvpStatus: 'attending', companions: 19 }), // 20 heads attending & sent
    makeGuest({ id: 'g2', invitationStatus: 'delivered', rsvpStatus: 'attending', companions: 14, childrenCount: 1 }), // 16 heads attending & sent (total attending = 36)
    makeGuest({ id: 'g3', invitationStatus: 'sent', rsvpStatus: 'pending', companions: 19 }), // 20 heads sent (total sent = 56)
    makeGuest({ id: 'g4', invitationStatus: 'not_sent', rsvpStatus: 'pending', companions: 9 }), // 10 heads not sent
  ];

  // Case A: Price EXCLUDES Service Charge (10%) and VAT (7%)
  const configExcl = {
    ...DEFAULT_CATERING_CONFIG,
    pricePerTable: 10000,
    seatsPerTable: 10,
    reserveTables: 2,
    serviceChargePct: 10,
    vatPct: 7,
    priceIncludesServiceAndVat: false,
    beverageCost: 15000,
    corkageCost: 5000,
    extraCosts: [{ id: 'x1', label: 'ค่าเปิดไฟเพิ่ม', amount: 10000 }],
    depositPaid: 50000,
    guestBasis: 'custom' as const,
    customGuestCount: 120,
  };

  const resExcl = calculateAllCateringScenarios(configExcl, guests);
  assert.equal(resExcl.counts.attendingHeads, 36);
  assert.equal(resExcl.counts.sentInvitationHeads, 56);

  // Attending: ceil(36/10) = 4 + 2 reserve = 6 tables -> 60,000 + 30,000 extras = 90,000
  // +10% SC = 99,000 -> +7% VAT = 105,930
  assert.equal(resExcl.scenarios.attending.mainTables, 4);
  assert.equal(resExcl.scenarios.attending.totalTables, 6);
  assert.equal(Math.round(resExcl.scenarios.attending.grandTotal), 105930);
  assert.equal(Math.round(resExcl.scenarios.attending.remainingAfterDeposit), 55930);

  // Invited (sent cards): ceil(56/10) = 6 + 2 reserve = 8 tables -> 80,000 + 30,000 = 110,000
  // +10% SC = 121,000 -> +7% VAT = 129,470
  assert.equal(resExcl.scenarios.invited.totalTables, 8);
  assert.equal(Math.round(resExcl.scenarios.invited.grandTotal), 129470);

  // Custom (120 guests): ceil(120/10) = 12 + 2 = 14 tables -> 140,000 + 30,000 = 170,000
  // +10% SC (17,000) = 187,000 -> +7% VAT (13,090) = 200,090; remaining after 50,000 deposit = 150,090
  assert.equal(resExcl.activeScenario.totalTables, 14);
  assert.equal(Math.round(resExcl.activeScenario.serviceChargeAmount), 17000);
  assert.equal(Math.round(resExcl.activeScenario.vatAmount), 13090);
  assert.equal(Math.round(resExcl.activeScenario.grandTotal), 200090);
  assert.equal(Math.round(resExcl.activeScenario.remainingAfterDeposit), 150090);
  assert.ok(Math.abs(resExcl.activeScenario.averagePerGuest - 200090 / 120) < 0.01);

  // Case B: Price INCLUDES Service Charge (10%) and VAT (7%) (Net)
  const configIncl = { ...configExcl, priceIncludesServiceAndVat: true };
  const resIncl = calculateAllCateringScenarios(configIncl, guests);
  assert.equal(Math.round(resIncl.activeScenario.grandTotal), 170000);
  assert.equal(Math.round(resIncl.activeScenario.remainingAfterDeposit), 120000);
  // Check back-calculation consistency: beforeSC + SC + VAT === grandTotal
  const recon =
    resIncl.activeScenario.beforeServiceAndVat +
    resIncl.activeScenario.serviceChargeAmount +
    resIncl.activeScenario.vatAmount;
  assert.ok(Math.abs(recon - 170000) < 0.01);
});

test('Feature 4: Two-party settlement handles non-50/50 ratios, multiple payers, excludes joint/sponsor, and only settles paid amounts', () => {
  const names = derivePartyNames({ coupleNames: 'คุณพลอย & คุณนนท์' });
  assert.equal(names.party1Name, 'คุณพลอย');
  assert.equal(names.party2Name, 'คุณนนท์');

  const budgetItems: BudgetItem[] = [
    // Item 1: Paid 100,000 by Party 1, uses default 60/40 -> P1 should 60,000, P2 should 40,000
    makeBudgetItem({
      id: 'b1', category: 'สถานที่', title: 'มัดจำสถานที่',
      actualAmount: 100000, paidAmount: 100000, payerType: 'party1',
    }),
    // Item 2: Paid 40,000 by Party 2, category override for 'ช่างภาพ' = 70/30 -> P1 should 28,000, P2 should 12,000
    makeBudgetItem({
      id: 'b2', category: 'ช่างภาพ', title: 'ช่างภาพนิ่งและวิดีโอ',
      actualAmount: 40000, paidAmount: 40000, payerType: 'party2',
    }),
    // Item 3: Paid 50,000 by Party 2, item override = 20/80 -> P1 should 10,000, P2 should 40,000
    // Plus 30,000 UNPAID (must NOT enter settlement, only expected unpaid!)
    makeBudgetItem({
      id: 'b3', category: 'ชุด', title: 'ชุดแต่งงาน',
      actualAmount: 80000, paidAmount: 50000, payerType: 'party2', splitParty1Pct: 20,
    }),
    // Item 4: Paid 60,000 by JOINT (กองกลาง) -> MUST NOT enter settlement!
    makeBudgetItem({
      id: 'b4', category: 'อาหาร', title: 'ค่าอาหารบางส่วน',
      actualAmount: 100000, paidAmount: 60000, payerType: 'joint',
    }),
    // Item 5: Paid 80,000 by SPONSOR (คุณพ่อคุณแม่) -> MUST NOT enter settlement!
    makeBudgetItem({
      id: 'b5', category: 'สินสอด', title: 'ผู้ใหญ่ช่วยสนับสนุน',
      actualAmount: 80000, paidAmount: 80000, payerType: 'sponsor', payerDetail: 'คุณพ่อคุณแม่',
    }),
    // Item 6: Completely UNPAID 50,000 assigned to Party 1 -> 0 paid, 50,000 expected unpaid (60/40 = 30k/20k)
    makeBudgetItem({
      id: 'b6', category: 'ตกแต่ง', title: 'ดอกไม้ตกแต่ง',
      actualAmount: 50000, paidAmount: 0, payerType: 'party1',
    }),
  ];

  const summary = computeTwoPartySummary(budgetItems, {
    coupleNames: 'คุณพลอย & คุณนนท์',
    defaultSplitParty1Pct: 60,
    categorySplitOverrides: { ช่างภาพ: 70 },
  });

  // Settlement Pool = b1(100k) + b2(40k) + b3_paid(50k) = 190,000
  assert.equal(summary.settlementPoolPaid, 190000);
  assert.equal(summary.party1Paid, 100000);
  assert.equal(summary.party2Paid, 90000);

  // Should pay:
  // P1: 60,000 (b1) + 28,000 (b2) + 10,000 (b3) = 98,000
  // P2: 40,000 (b1) + 12,000 (b2) + 40,000 (b3) = 92,000
  assert.equal(summary.party1ShouldPay, 98000);
  assert.equal(summary.party2ShouldPay, 92000);

  // Diff: P1 = +2,000, P2 = -2,000 -> คุณนนท์ (P2) transfers 2,000 to คุณพลอย (P1)
  assert.equal(summary.party1Diff, 2000);
  assert.equal(summary.party2Diff, -2000);
  assert.equal(summary.transferFrom, 'คุณนนท์');
  assert.equal(summary.transferTo, 'คุณพลอย');
  assert.equal(summary.transferAmount, 2000);

  // Joint & Sponsor excluded from settlement and tracked separately
  assert.equal(summary.jointPaid, 60000);
  assert.equal(summary.sponsorPaid, 80000);
  assert.equal(summary.sponsorsBreakdown.length, 1);
  assert.equal(summary.sponsorsBreakdown[0].name, 'คุณพ่อคุณแม่');
  assert.equal(summary.sponsorsBreakdown[0].paidAmount, 80000);

  // Expected unpaid: b3(30k @ 20/80 = 6k/24k) + b4(40k joint) + b6(50k @ 60/40 = 30k/20k) = 120,000 total
  assert.equal(summary.totalExpectedUnpaid, 120000);
  assert.equal(summary.expectedParty1Unpaid, 36000);
  assert.equal(summary.expectedParty2Unpaid, 44000);
  assert.equal(summary.expectedJointUnpaid, 40000);
  assert.equal(summary.expectedSponsorUnpaid, 0);
});
