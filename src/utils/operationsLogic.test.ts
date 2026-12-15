import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeMorningPrepWarnings,
  buildHelperLineMessage,
  buildShotListCsvRows,
  calculateReverseMorningSchedule,
  computeCoupleTravelBudgetCandidates,
  computePostDocProgress,
  computeShuttleOccupancy,
  detectHelperTimeConflicts,
  generateDefaultMorningActivities,
  generateDefaultPostDocItems,
  minutesToTime,
  previewShiftedMorningSchedule,
  summarizeHelpers,
  summarizeTravelByDate,
} from './operationsLogic';
import {
  BudgetItem,
  CeremonyItem,
  HelperItem,
  MorningPrepItem,
  PhotoShotItem,
  PostDocItem,
  ShuttleItem,
  TravelGroupItem,
} from '../types/wedding';

test('Feature #5: detects helper time conflicts across ceremonies and duplicate entries, and builds strict LINE message', () => {
  const ceremonies: CeremonyItem[] = [
    {
      id: 'c1',
      type: 'khan-maak',
      title: 'แห่ขันหมาก',
      enabled: true,
      timeStart: '08:00',
      timeEnd: '09:00',
      location: 'หน้างาน',
      gateEnvelopeCount: 0,
      steps: [],
      itemsToPrepare: [],
      participants: [],
      sinsodItems: [],
      elderGifts: [],
      notes: '',
      order: 0,
    },
    {
      id: 'c2',
      type: 'engagement',
      title: 'สวมแหวน',
      enabled: true,
      timeStart: '08:45',
      timeEnd: '09:30',
      location: 'ห้องพิธี',
      gateEnvelopeCount: 0,
      steps: [],
      itemsToPrepare: [],
      participants: [],
      sinsodItems: [],
      elderGifts: [],
      notes: '',
      order: 1,
    },
  ];

  const helpers: HelperItem[] = [
    {
      id: 'h1',
      name: 'นัท',
      side: 'ฝ่ายที่ 1',
      role: 'ผู้ถือพานขันหมาก',
      phone: '0811112222',
      duties: 'ถือพานสินสอด',
      meetingTime: '07:00',
      meetingEndTime: '09:00',
      meetingPoint: 'ล็อบบี้ชั้น 1',
      dressCode: 'ชุดไทยโทนครีม',
      status: 'accepted',
      ceremonyIds: ['c1', 'c2'],
      notes: '',
    },
    {
      id: 'h2',
      name: 'นัท',
      side: 'ฝ่ายที่ 1',
      role: 'ผู้ต้อนรับ',
      phone: '0811112222',
      duties: 'ต้อนรับผู้ใหญ่',
      meetingTime: '08:30',
      meetingEndTime: '10:00',
      meetingPoint: 'หน้าห้องบอลรูม',
      dressCode: '',
      status: 'invited',
      ceremonyIds: [],
      notes: '',
    },
  ];

  const conflicts = detectHelperTimeConflicts(helpers, ceremonies);
  assert.equal(conflicts.length, 2);
  assert.match(conflicts[0].reason, /แห่ขันหมาก/);
  assert.match(conflicts[1].reason, /เวลานัดหมายซ้อนทับ/);

  const summary = summarizeHelpers(helpers, ceremonies);
  assert.equal(summary.total, 2);
  assert.equal(summary.accepted, 1);
  assert.equal(summary.byCeremony[0].helpers.length, 1);

  const lineMsg = buildHelperLineMessage(
    helpers[0],
    {
      coupleNames: 'กานต์ & พลอย',
      weddingDate: '2027-02-14',
      weddingDateTBD: false,
      venueName: 'โรงแรมริมน้ำ',
    },
    ['แห่ขันหมาก']
  );
  assert.match(lineMsg, /กานต์ & พลอย/);
  assert.match(lineMsg, /07:00–09:00 น\./);
  assert.match(lineMsg, /ล็อบบี้ชั้น 1/);
  assert.doesNotMatch(lineMsg, /หมายเหตุ:/); // Empty notes must NOT appear
});

test('Feature #6: shuttle overcapacity warning, daily travel summary, and anti-double-count budget candidates', () => {
  const groups: TravelGroupItem[] = [
    {
      id: 'g1',
      groupName: 'บ้านคุณลุงสมชาย',
      linkedGuestIds: [],
      adultsCount: 4,
      childrenCount: 2,
      needsLodging: true,
      hotelName: 'โรงแรมเอ',
      roomDetail: '2 ห้อง',
      checkInDate: '2027-02-13',
      checkOutDate: '2027-02-15',
      lodgingCost: 8000,
      lodgingPayer: 'couple',
      travelMethod: 'เครื่องบิน',
      arrivalDate: '2027-02-13',
      arrivalTime: '14:30',
      arrivalLocation: 'สนามบินดอนเมือง',
      needsShuttle: true,
      vehiclePlateParking: '',
      caretakerHelperId: 'h1',
      caretakerName: 'นัท',
      specialNeeds: ['ผู้สูงอายุ'],
      notes: '',
      budgetSyncedLodgingId: '',
    },
    {
      id: 'g2',
      groupName: 'บ้านคุณป้าสุดา',
      linkedGuestIds: [],
      adultsCount: 5,
      childrenCount: 0,
      needsLodging: true,
      hotelName: 'โรงแรมเอ',
      roomDetail: '2 ห้อง',
      checkInDate: '2027-02-13',
      checkOutDate: '2027-02-14',
      lodgingCost: 5000,
      lodgingPayer: 'guest',
      travelMethod: 'รถตู้ส่วนตัว',
      arrivalDate: '2027-02-13',
      arrivalTime: '11:00',
      arrivalLocation: 'โรงแรมเอ',
      needsShuttle: true,
      vehiclePlateParking: 'กข 1234',
      caretakerHelperId: '',
      caretakerName: '',
      specialNeeds: [],
      notes: '',
      budgetSyncedLodgingId: '',
    },
  ];

  const shuttle: ShuttleItem = {
    id: 's1',
    date: '2027-02-13',
    time: '15:00',
    origin: 'สนามบินดอนเมือง',
    destination: 'โรงแรมเอ',
    seatCapacity: 9,
    driverOrCompany: 'รถตู้ทีมบี',
    driverPhone: '0890001111',
    cost: 2500,
    payer: 'couple',
    assignedGroupIds: ['g1', 'g2'],
    notes: '',
    budgetSyncedId: '',
  };

  const occ = computeShuttleOccupancy(shuttle, groups);
  assert.equal(occ.assignedPeople, 11);
  assert.equal(occ.isOverCapacity, true);
  assert.equal(occ.overflowCount, 2);

  const byDate = summarizeTravelByDate(groups);
  assert.equal(byDate.length, 2); // Feb 13 and Feb 14 nights
  assert.equal(byDate[0].date, '2027-02-13');
  assert.equal(byDate[0].stayingPeople, 11);
  assert.equal(byDate[0].arrivals[0].groupName, 'บ้านคุณป้าสุดา'); // 11:00 sorted before 14:30
  assert.equal(byDate[1].date, '2027-02-14');
  assert.equal(byDate[1].stayingPeople, 6);

  const existingBudget: BudgetItem[] = [
    {
      id: 'b1',
      category: 'ที่พัก',
      title: 'ค่าที่พักญาติ: บ้านคุณลุงสมชาย',
      estimatedAmount: 8000,
      actualAmount: 8000,
      paidAmount: 0,
      payer: 'กองกลาง',
      dueDate: '',
      vendorName: '',
      notes: '[travel-group:g1] ห้อง: 2 ห้อง',
      installments: [],
    },
  ];

  const candidates = computeCoupleTravelBudgetCandidates(groups, [shuttle], existingBudget);
  assert.equal(candidates.length, 2); // Only couple-paid g1 lodging & s1 shuttle (not guest-paid g2)
  assert.equal(candidates[0].alreadySynced, true); // g1 detected by note tag -> prevents double-counting
  assert.equal(candidates[1].alreadySynced, false); // s1 shuttle ready to push
});

test('Feature #7: shot list CSV hides phone numbers by default and shows only on explicit opt-in', () => {
  const shots: PhotoShotItem[] = [
    {
      id: 'p1',
      kind: 'family-set',
      phase: 'family',
      title: 'คู่บ่าวสาวกับครอบครัวฝ่ายที่ 1',
      ceremonyOrTime: '10:30',
      people: ['คุณพ่อสมศักดิ์', 'นัท'],
      location: 'เวทีพิธี',
      priority: 'must',
      photographerNotes: 'มุมกว้าง',
      callerName: 'นัท',
      status: 'pending',
      order: 0,
    },
  ];
  const guests = [{ name: 'คุณพ่อสมศักดิ์', phone: '081-999-8888' }];
  const helpers = [{ name: 'นัท', phone: '089-777-6666' }];

  const defaultOut = buildShotListCsvRows(shots, guests, helpers, false);
  const peopleColDefault = String(defaultOut.rows[0][4]);
  assert.equal(peopleColDefault, 'คุณพ่อสมศักดิ์, นัท');
  assert.doesNotMatch(peopleColDefault, /081-999-8888/);

  const optInOut = buildShotListCsvRows(shots, guests, helpers, true);
  const peopleColOptIn = String(optInOut.rows[0][4]);
  assert.match(peopleColOptIn, /081-999-8888/);
  assert.match(peopleColOptIn, /089-777-6666/);
});

test('Feature #8: reverse morning timeline calculation, time shift preview, owner overlap & vendor-ready warnings', () => {
  const items: MorningPrepItem[] = [
    {
      id: 'm1',
      kind: 'activity',
      party: 'party1',
      title: 'แต่งหน้าทำผม',
      durationMinutes: 90,
      bufferMinutes: 10,
      owner: 'ช่างเมคอัพพี่แอน',
      location: 'ห้อง 101',
      itemsNeeded: '',
      notes: '',
      checked: false,
      order: 0,
    },
    {
      id: 'm2',
      kind: 'activity',
      party: 'party1',
      title: 'แต่งชุดและเดินทาง',
      durationMinutes: 40,
      bufferMinutes: 15,
      owner: '',
      location: 'ห้อง 101',
      itemsNeeded: '',
      notes: '',
      checked: false,
      order: 1,
    },
    {
      id: 'm3',
      kind: 'activity',
      party: 'party2',
      title: 'แต่งหน้าฝ่ายที่ 2',
      durationMinutes: 60,
      bufferMinutes: 10,
      owner: 'ช่างเมคอัพพี่แอน',
      location: 'ห้อง 102',
      itemsNeeded: '',
      notes: '',
      checked: false,
      order: 0,
    },
    {
      id: 'm4',
      kind: 'activity',
      party: 'party2',
      title: 'เดินทางไปสถานที่',
      durationMinutes: 30,
      bufferMinutes: 15,
      owner: '',
      location: '',
      itemsNeeded: '',
      notes: '',
      checked: false,
      order: 1,
    },
  ];

  // Target 08:09 (489 mins)
  // party1: m2 ends at 489 (buf 15 -> end 474, dur 40 -> start 434 = 07:14)
  //         m1 ends at 434 (buf 10 -> end 424, dur 90 -> start 334 = 05:34)
  const p1 = calculateReverseMorningSchedule(items, '08:09', 'party1');
  const p2 = calculateReverseMorningSchedule(items, '08:09', 'party2');

  assert.equal(p1[0].startTime, '05:34');
  assert.equal(p1[0].endTime, '07:04');
  assert.equal(p1[1].startTime, '07:14');
  assert.equal(p1[1].endTime, '07:54');
  assert.equal(p1[1].bufferEndTime, '08:09');

  // party2: m4 start = 489 - 15 - 30 = 444 (07:24); m3 end = 434 (07:14), start = 374 (06:14)
  assert.equal(p2[0].startTime, '06:14');
  assert.equal(p2[0].endTime, '07:14');

  // Warnings: same owner overlaps (05:34-07:04 vs 06:14-07:14) AND p1 starts before 06:00 vendorReadyTime
  const warnings = analyzeMorningPrepWarnings(p1, p2, 'ฝ่ายที่ 1', 'ฝ่ายที่ 2', '06:00');
  assert.ok(warnings.some((w) => w.type === 'owner-overlap'));
  assert.ok(warnings.some((w) => w.type === 'before-vendor-ready'));

  // Time shift from 08:09 -> 09:09 (+60 mins)
  const preview = previewShiftedMorningSchedule(items, '08:09', '09:09', 'ฝ่ายที่ 1', 'ฝ่ายที่ 2');
  assert.equal(preview.deltaMinutes, 60);
  const m1Change = preview.changes.find((c) => c.itemId === 'm1');
  assert.equal(m1Change?.oldStart, '05:34');
  assert.equal(m1Change?.newStart, '06:34');

  // Negative minute formatting (before midnight)
  assert.equal(minutesToTime(-30), '23:30 (คืนก่อนงาน)');

  // Default morning template generates editable activities
  assert.equal(generateDefaultMorningActivities('party1').length, 6);
});

test('Feature #9: post-wedding doc progress, category hiding, overdue alerts, and zero sensitive PII fields', () => {
  const templates = generateDefaultPostDocItems();
  assert.equal(templates.length, 11);
  // Ensure zero legal/fee claims in default neutral templates
  for (const t of templates) {
    assert.equal(t.agency, '');
    assert.equal(t.requiredDocsText, '');
    assert.doesNotMatch(t.title, /บาท|ฟรี|มาตรา|ต้องนำ/);
  }

  const items: PostDocItem[] = [
    {
      id: 'd1',
      category: 'ธนาคารและบัตร',
      title: 'แจ้งปรับปรุงบัญชีธนาคาร',
      ownerParty: 'both',
      agency: 'ธนาคาร',
      requiredDocsText: 'เตรียมเอกสารตามที่ธนาคารแจ้ง',
      dueDate: '2026-01-01',
      status: 'not_prepared',
      officialUrl: '',
      notes: '',
    },
    {
      id: 'd2',
      category: 'ภาษี',
      title: 'วางแผนภาษีประจำปี',
      ownerParty: 'party1',
      agency: '',
      requiredDocsText: '',
      dueDate: '2027-03-31',
      status: 'done',
      officialUrl: '',
      notes: '',
    },
    {
      id: 'd3',
      category: 'หนังสือเดินทาง/วีซ่า (ถ้ามี)',
      title: 'ตรวจหนังสือเดินทาง',
      ownerParty: 'party2',
      agency: '',
      requiredDocsText: '',
      dueDate: '2026-01-02',
      status: 'prepared',
      officialUrl: '',
      notes: '',
    },
  ];

  const progress = computePostDocProgress(items, ['หนังสือเดินทาง/วีซ่า (ถ้ามี)'], '2026-06-01');
  assert.equal(progress.total, 2);
  assert.equal(progress.done, 1);
  assert.equal(progress.percent, 50);
  assert.equal(progress.overdueItems.length, 1);
  assert.equal(progress.overdueItems[0].id, 'd1');
});
