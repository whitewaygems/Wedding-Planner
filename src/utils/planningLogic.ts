import {
  AuspiciousItem,
  BudgetItem,
  BudgetPayerType,
  CateringCalcConfig,
  CateringGuestBasis,
  CeremonyItem,
  GuestItem,
  OutboundEnvelopeItem,
  OutboundEnvelopeStatus,
  ScheduleItem,
  WeddingDoc,
} from '../types/wedding';
import { getGuestSeatCount } from './thaiFormat';

// ============================================================================
// 1. Outbound Envelopes (ซองที่ต้องจ่าย)
// ============================================================================

export function getOutboundEnvelopeTotal(item: Pick<OutboundEnvelopeItem, 'quantity' | 'amountPerEnvelope'>): number {
  const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
  const amt = Math.max(0, Number(item.amountPerEnvelope) || 0);
  return qty * amt;
}

export interface OutboundEnvelopeSummary {
  totalEnvelopesCount: number;
  totalAmount: number;
  byCategory: {
    category: string;
    itemCount: number;
    envelopeCount: number;
    totalAmount: number;
  }[];
  byStatus: Record<
    OutboundEnvelopeStatus,
    {
      itemCount: number;
      envelopeCount: number;
      totalAmount: number;
    }
  >;
  byHolder: {
    holder: string;
    items: (OutboundEnvelopeItem & { totalAmount: number })[];
    envelopeCount: number;
    totalAmount: number;
  }[];
}

export function computeOutboundEnvelopeSummary(items: OutboundEnvelopeItem[]): OutboundEnvelopeSummary {
  let totalEnvelopesCount = 0;
  let totalAmount = 0;

  const catMap = new Map<string, { itemCount: number; envelopeCount: number; totalAmount: number }>();
  const holderMap = new Map<
    string,
    { items: (OutboundEnvelopeItem & { totalAmount: number })[]; envelopeCount: number; totalAmount: number }
  >();
  const byStatus: OutboundEnvelopeSummary['byStatus'] = {
    not_prepared: { itemCount: 0, envelopeCount: 0, totalAmount: 0 },
    prepared: { itemCount: 0, envelopeCount: 0, totalAmount: 0 },
    handed: { itemCount: 0, envelopeCount: 0, totalAmount: 0 },
  };

  for (const item of items) {
    const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
    const itemTotal = getOutboundEnvelopeTotal(item);
    totalEnvelopesCount += qty;
    totalAmount += itemTotal;

    const catKey = item.category.trim() || 'ซองอื่น ๆ';
    const catCur = catMap.get(catKey) ?? { itemCount: 0, envelopeCount: 0, totalAmount: 0 };
    catCur.itemCount += 1;
    catCur.envelopeCount += qty;
    catCur.totalAmount += itemTotal;
    catMap.set(catKey, catCur);

    const statusKey: OutboundEnvelopeStatus =
      item.status === 'prepared' || item.status === 'handed' ? item.status : 'not_prepared';
    byStatus[statusKey].itemCount += 1;
    byStatus[statusKey].envelopeCount += qty;
    byStatus[statusKey].totalAmount += itemTotal;

    const holderKey = item.holder.trim() || 'ยังไม่ระบุผู้ถือซอง';
    const holderCur = holderMap.get(holderKey) ?? { items: [], envelopeCount: 0, totalAmount: 0 };
    holderCur.items.push({ ...item, totalAmount: itemTotal });
    holderCur.envelopeCount += qty;
    holderCur.totalAmount += itemTotal;
    holderMap.set(holderKey, holderCur);
  }

  return {
    totalEnvelopesCount,
    totalAmount,
    byCategory: Array.from(catMap.entries()).map(([category, v]) => ({ category, ...v })),
    byStatus,
    byHolder: Array.from(holderMap.entries())
      .map(([holder, v]) => ({ holder, ...v }))
      .sort((a, b) => a.holder.localeCompare(b.holder, 'th')),
  };
}

export interface DuplicateEnvelopeBudgetWarning {
  budgetItemId: string;
  budgetTitle: string;
  budgetCategory: string;
  budgetAmount: number;
  reason: string;
  sameCategory: boolean;
}

const ENVELOPE_KEYWORDS = [
  'ซอง',
  'กั้นประตู',
  'ปัจจัยพระ',
  'ปัจจัยถวาย',
  'ถวายพระ',
  'เถ้าแก่',
  'รับไหว้',
  'ค่าตอบแทนพิธีกร',
  'ค่าตอบแทนนายพิธี',
];

export function detectDuplicateEnvelopeBudgetItems(
  envelopes: OutboundEnvelopeItem[],
  budgetItems: BudgetItem[]
): DuplicateEnvelopeBudgetWarning[] {
  if (envelopes.length === 0) return [];

  const recipientTokens = envelopes
    .map((e) => e.recipient.trim().toLowerCase())
    .filter((t) => t.length >= 2);
  const categoryTokens = envelopes
    .map((e) => e.category.trim().toLowerCase())
    .filter((t) => t.length >= 2 && t !== 'ซองอื่น ๆ');

  const warnings: DuplicateEnvelopeBudgetWarning[] = [];

  for (const item of budgetItems) {
    const amount = Math.max(
      Number(item.actualAmount) || 0,
      Number(item.estimatedAmount) || 0,
      Number(item.paidAmount) || 0
    );
    if (amount <= 0) continue;

    const normTitle = `${item.title} ${item.notes}`.toLowerCase();

    if (item.category === 'ซองและค่าตอบแทน') {
      warnings.push({
        budgetItemId: item.id,
        budgetTitle: item.title,
        budgetCategory: item.category,
        budgetAmount: amount,
        reason: 'อยู่ในหมวด "ซองและค่าตอบแทน" อยู่แล้ว (ระบบไม่นับซ้ำในยอดรวมงบ)',
        sameCategory: true,
      });
      continue;
    }

    const matchedKeyword = ENVELOPE_KEYWORDS.find((kw) => normTitle.includes(kw));
    const matchedRecipient = recipientTokens.find((rec) => normTitle.includes(rec));
    const matchedCategory = categoryTokens.find((cat) => normTitle.includes(cat));

    if (matchedKeyword || matchedRecipient || matchedCategory) {
      warnings.push({
        budgetItemId: item.id,
        budgetTitle: item.title,
        budgetCategory: item.category,
        budgetAmount: amount,
        reason: `รายการในหมวด "${item.category}" อาจซ้ำกับซองที่ต้องจ่าย (${matchedRecipient || matchedCategory || matchedKeyword})`,
        sameCategory: false,
      });
    }
  }

  return warnings;
}

// ============================================================================
// 2. Auspicious Schedule (ตารางฤกษ์)
// ============================================================================

export function timeToMinutes(timeStr: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec((timeStr || '').trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function sortAuspiciousItems(items: AuspiciousItem[]): AuspiciousItem[] {
  return [...items].sort((a, b) => {
    const dateCmp = (a.date || '').localeCompare(b.date || '');
    if (dateCmp !== 0) return dateCmp;
    const minA = timeToMinutes(a.timeStart) ?? 9999;
    const minB = timeToMinutes(b.timeStart) ?? 9999;
    if (minA !== minB) return minA - minB;
    return a.ceremonyTitle.localeCompare(b.ceremonyTitle, 'th');
  });
}

export interface AuspiciousWarning {
  type: 'invalid-range' | 'collision' | 'order-reversal';
  itemIds: string[];
  message: string;
}

const DEFAULT_THAI_CEREMONY_SEQUENCE: string[] = [
  'monk-blessing',
  'khan-maak',
  'gate-ceremony',
  'proposal',
  'sinsod-counting',
  'engagement',
  'rab-wai',
  'rod-nam-sang',
  'chinese-tea',
  'phuk-kho-mue',
  'bed-blessing',
  'christian-ceremony',
  'islamic-nikah',
  'reception',
  'after-party',
];

function resolveCeremonyOrderIndex(
  item: AuspiciousItem,
  ceremonies: CeremonyItem[]
): number | null {
  const sortedCeremonies = [...ceremonies].sort((a, b) => a.order - b.order);
  if (item.ceremonyId) {
    const idx = sortedCeremonies.findIndex((c) => c.id === item.ceremonyId);
    if (idx >= 0) return idx;
  }
  const byTitleIdx = sortedCeremonies.findIndex(
    (c) => c.title.trim().toLowerCase() === item.ceremonyTitle.trim().toLowerCase()
  );
  if (byTitleIdx >= 0) return byTitleIdx;

  // Fallback to Thai template order if ceremony matches known title keywords
  const matchedCer = sortedCeremonies.find((c) =>
    item.ceremonyTitle.trim().toLowerCase().includes(c.title.trim().toLowerCase())
  );
  if (matchedCer) {
    const seqIdx = DEFAULT_THAI_CEREMONY_SEQUENCE.indexOf(matchedCer.type);
    if (seqIdx >= 0) return 100 + seqIdx;
  }
  return null;
}

export function analyzeAuspiciousConflicts(
  items: AuspiciousItem[],
  ceremonies: CeremonyItem[]
): AuspiciousWarning[] {
  const sorted = sortAuspiciousItems(items);
  const warnings: AuspiciousWarning[] = [];

  for (const item of sorted) {
    const start = timeToMinutes(item.timeStart);
    const end = item.timeEnd ? timeToMinutes(item.timeEnd) : null;
    if (start !== null && end !== null && end < start) {
      warnings.push({
        type: 'invalid-range',
        itemIds: [item.id],
        message: `ช่วงเวลาไม่ถูกต้อง: "${item.ceremonyTitle}" เวลาสิ้นสุด (${item.timeEnd}) มาก่อนเวลาเริ่ม (${item.timeStart})`,
      });
    }
  }

  // Group by date (empty date shares a single group)
  const byDate = new Map<string, AuspiciousItem[]>();
  for (const item of sorted) {
    const key = item.date || '__nodate__';
    const list = byDate.get(key) ?? [];
    list.push(item);
    byDate.set(key, list);
  }

  for (const dayItems of byDate.values()) {
    for (let i = 0; i < dayItems.length; i += 1) {
      for (let j = i + 1; j < dayItems.length; j += 1) {
        const a = dayItems[i];
        const b = dayItems[j];
        const aStart = timeToMinutes(a.timeStart);
        const aEnd = a.timeEnd ? timeToMinutes(a.timeEnd) : aStart;
        const bStart = timeToMinutes(b.timeStart);

        if (aStart !== null && bStart !== null) {
          const overlaps =
            aStart === bStart || (aEnd !== null && aEnd > aStart && bStart < aEnd);
          if (overlaps) {
            warnings.push({
              type: 'collision',
              itemIds: [a.id, b.id],
              message: `เวลาฤกษ์ชนกัน: "${a.ceremonyTitle}" (${a.timeStart}${a.timeEnd ? `–${a.timeEnd}` : ''}) ซ้อนทับกับ "${b.ceremonyTitle}" (${b.timeStart}${b.timeEnd ? `–${b.timeEnd}` : ''})`,
            });
          }

          // Check sequence reversal (a happens strictly earlier than b in time, yet a has higher ceremony order than b)
          const aOrder = resolveCeremonyOrderIndex(a, ceremonies);
          const bOrder = resolveCeremonyOrderIndex(b, ceremonies);
          if (aOrder !== null && bOrder !== null && bStart > aStart && aOrder > bOrder) {
            warnings.push({
              type: 'order-reversal',
              itemIds: [a.id, b.id],
              message: `ลำดับพิธีย้อนกัน: "${b.ceremonyTitle}" (${b.timeStart}) ตามลำดับพิธีควรมาก่อน "${a.ceremonyTitle}" (${a.timeStart})`,
            });
          }
        }
      }
    }
  }

  return warnings;
}

export interface AuspiciousSyncDrift {
  auspiciousItem: AuspiciousItem;
  scheduleItem: ScheduleItem;
}

export function findAuspiciousSyncDrifts(
  auspiciousItems: AuspiciousItem[],
  scheduleItems: ScheduleItem[]
): AuspiciousSyncDrift[] {
  const auspiciousById = new Map(auspiciousItems.map((a) => [a.id, a]));
  const drifts: AuspiciousSyncDrift[] = [];

  for (const sch of scheduleItems) {
    if (!sch.sourceAuspiciousId) continue;
    const src = auspiciousById.get(sch.sourceAuspiciousId);
    if (!src) continue;

    const currentTimeChanged =
      sch.timeStart !== src.timeStart || (sch.timeEnd || '') !== (src.timeEnd || '');
    const snapshotChanged =
      (sch.importedTimeStart !== undefined && sch.importedTimeStart !== src.timeStart) ||
      (sch.importedTimeEnd !== undefined && (sch.importedTimeEnd || '') !== (src.timeEnd || ''));

    if (currentTimeChanged || snapshotChanged) {
      drifts.push({ auspiciousItem: src, scheduleItem: sch });
    }
  }

  return drifts;
}

export function buildScheduleCuesFromAuspicious(
  auspiciousItems: AuspiciousItem[],
  existingSchedule: ScheduleItem[]
): {
  toAdd: Omit<ScheduleItem, 'id' | 'createdAt' | 'updatedAt'>[];
  alreadyImportedIds: string[];
} {
  const importedIds = new Set(
    existingSchedule.map((s) => s.sourceAuspiciousId).filter((id): id is string => Boolean(id))
  );

  const sorted = sortAuspiciousItems(auspiciousItems);
  const toAdd: Omit<ScheduleItem, 'id' | 'createdAt' | 'updatedAt'>[] = [];
  const alreadyImportedIds: string[] = [];
  let nextOrder = existingSchedule.length;

  for (const item of sorted) {
    if (importedIds.has(item.id)) {
      alreadyImportedIds.push(item.id);
      continue;
    }
    const kindLabel = item.kind === 'auspicious' ? 'ฤกษ์ดี' : 'ฤกษ์สะดวก';
    const noteParts = [
      `[${kindLabel}]`,
      item.advisor ? `ผู้ให้ฤกษ์: ${item.advisor}` : '',
      item.notes || '',
    ].filter(Boolean);

    toAdd.push({
      timeStart: item.timeStart,
      timeEnd: item.timeEnd || '',
      title: `${item.ceremonyTitle} (${kindLabel})`.slice(0, 200),
      location: item.location.slice(0, 160),
      owner: 'นายพิธี / ทีมรันคิว',
      notes: noteParts.join(' · ').slice(0, 1000),
      order: nextOrder,
      sourceAuspiciousId: item.id,
      importedTimeStart: item.timeStart,
      importedTimeEnd: item.timeEnd || '',
    });
    nextOrder += 1;
  }

  return { toAdd, alreadyImportedIds };
}

// ============================================================================
// 3. Catering Calculator (ตัวคำนวณค่าอาหาร)
// ============================================================================

export const DEFAULT_CATERING_CONFIG: CateringCalcConfig = {
  pricePerTable: 0,
  seatsPerTable: 10,
  reserveTables: 0,
  serviceChargePct: 0,
  vatPct: 7,
  priceIncludesServiceAndVat: false,
  beverageCost: 0,
  corkageCost: 0,
  extraCosts: [],
  depositPaid: 0,
  guestBasis: 'attending',
  customGuestCount: 0,
};

export interface CateringScenarioResult {
  basis: CateringGuestBasis;
  label: string;
  guestCount: number;
  mainTables: number;
  reserveTables: number;
  totalTables: number;
  tableSubtotal: number;
  extrasSubtotal: number;
  baseEnteredAmount: number;
  beforeServiceAndVat: number;
  serviceChargeAmount: number;
  subtotalAfterService: number;
  vatAmount: number;
  grandTotal: number;
  averagePerGuest: number;
  depositPaid: number;
  remainingAfterDeposit: number;
  formulaSteps: string[];
}

export function getGuestBasisCounts(guests: GuestItem[]) {
  let attendingHeads = 0;
  let sentInvitationHeads = 0;
  let totalListHeads = 0;

  for (const g of guests) {
    const seats = getGuestSeatCount(g);
    totalListHeads += seats;
    if (g.rsvpStatus === 'attending') {
      attendingHeads += seats;
    }
    if (g.invitationStatus === 'sent' || g.invitationStatus === 'delivered') {
      sentInvitationHeads += seats;
    }
  }

  return {
    attendingHeads,
    sentInvitationHeads,
    totalListHeads,
  };
}

export function calculateCateringScenario(
  config: CateringCalcConfig,
  basis: CateringGuestBasis,
  label: string,
  guestCount: number
): CateringScenarioResult {
  const safeGuests = Math.max(0, Math.floor(Number(guestCount) || 0));
  const seatsPerTable = Math.max(1, Math.floor(Number(config.seatsPerTable) || 10));
  const reserveTables = Math.max(0, Math.floor(Number(config.reserveTables) || 0));
  const pricePerTable = Math.max(0, Number(config.pricePerTable) || 0);
  const serviceChargePct = Math.max(0, Number(config.serviceChargePct) || 0);
  const vatPct = Math.max(0, Number(config.vatPct) || 0);
  const beverageCost = Math.max(0, Number(config.beverageCost) || 0);
  const corkageCost = Math.max(0, Number(config.corkageCost) || 0);
  const otherExtras = (config.extraCosts || []).reduce(
    (sum, item) => sum + Math.max(0, Number(item.amount) || 0),
    0
  );
  const depositPaid = Math.max(0, Number(config.depositPaid) || 0);

  const mainTables = safeGuests > 0 ? Math.ceil(safeGuests / seatsPerTable) : 0;
  const totalTables = mainTables + reserveTables;
  const tableSubtotal = totalTables * pricePerTable;
  const extrasSubtotal = beverageCost + corkageCost + otherExtras;
  const baseEnteredAmount = tableSubtotal + extrasSubtotal;

  let beforeServiceAndVat = baseEnteredAmount;
  let serviceChargeAmount = 0;
  let subtotalAfterService = baseEnteredAmount;
  let vatAmount = 0;
  let grandTotal = baseEnteredAmount;
  const formulaSteps: string[] = [];

  formulaSteps.push(
    `จำนวนโต๊ะ = ปัดขึ้น(${safeGuests} ÷ ${seatsPerTable}) + โต๊ะสำรอง ${reserveTables} = ${mainTables} + ${reserveTables} = ${totalTables} โต๊ะ`
  );
  formulaSteps.push(
    `ค่าอาหาร (${totalTables} × ${pricePerTable.toLocaleString('en-US')}) + เครื่องดื่ม/เปิดขวด/ค่าใช้จ่ายเพิ่ม (${extrasSubtotal.toLocaleString('en-US')}) = ${baseEnteredAmount.toLocaleString('en-US')} บาท`
  );

  if (config.priceIncludesServiceAndVat) {
    // Price entered is already Net (includes Service Charge + VAT)
    grandTotal = baseEnteredAmount;
    subtotalAfterService = vatPct > 0 ? grandTotal / (1 + vatPct / 100) : grandTotal;
    vatAmount = grandTotal - subtotalAfterService;
    beforeServiceAndVat =
      serviceChargePct > 0 ? subtotalAfterService / (1 + serviceChargePct / 100) : subtotalAfterService;
    serviceChargeAmount = subtotalAfterService - beforeServiceAndVat;

    formulaSteps.push(
      `ราคารวมค่าบริการและ VAT แล้ว → ถอดยอดก่อนค่าบริการ ${Math.round(beforeServiceAndVat).toLocaleString('en-US')} → ค่าบริการ ${serviceChargePct}% (${Math.round(serviceChargeAmount).toLocaleString('en-US')}) → VAT ${vatPct}% (${Math.round(vatAmount).toLocaleString('en-US')}) = ยอดสุทธิ ${Math.round(grandTotal).toLocaleString('en-US')} บาท`
    );
  } else {
    // Price entered excludes Service Charge and VAT (++ compounding: Base -> +SC -> +VAT)
    beforeServiceAndVat = baseEnteredAmount;
    serviceChargeAmount = beforeServiceAndVat * (serviceChargePct / 100);
    subtotalAfterService = beforeServiceAndVat + serviceChargeAmount;
    vatAmount = subtotalAfterService * (vatPct / 100);
    grandTotal = subtotalAfterService + vatAmount;

    formulaSteps.push(
      `ก่อนค่าบริการและ VAT ${Math.round(beforeServiceAndVat).toLocaleString('en-US')} → +ค่าบริการ ${serviceChargePct}% (${Math.round(serviceChargeAmount).toLocaleString('en-US')}) = ${Math.round(subtotalAfterService).toLocaleString('en-US')} → +VAT ${vatPct}% (${Math.round(vatAmount).toLocaleString('en-US')}) = ยอดสุทธิ ${Math.round(grandTotal).toLocaleString('en-US')} บาท`
    );
  }

  const averagePerGuest = safeGuests > 0 ? grandTotal / safeGuests : 0;
  const remainingAfterDeposit = Math.max(0, grandTotal - depositPaid);

  return {
    basis,
    label,
    guestCount: safeGuests,
    mainTables,
    reserveTables,
    totalTables,
    tableSubtotal,
    extrasSubtotal,
    baseEnteredAmount,
    beforeServiceAndVat,
    serviceChargeAmount,
    subtotalAfterService,
    vatAmount,
    grandTotal,
    averagePerGuest,
    depositPaid,
    remainingAfterDeposit,
    formulaSteps,
  };
}

export function calculateAllCateringScenarios(
  config: CateringCalcConfig,
  guests: GuestItem[]
): {
  counts: ReturnType<typeof getGuestBasisCounts>;
  scenarios: Record<CateringGuestBasis, CateringScenarioResult>;
  activeScenario: CateringScenarioResult;
} {
  const counts = getGuestBasisCounts(guests);
  const attending = calculateCateringScenario(config, 'attending', 'แขกตอบรับแล้ว', counts.attendingHeads);
  const invited = calculateCateringScenario(config, 'invited', 'ส่งการ์ดทั้งหมด', counts.sentInvitationHeads);
  const custom = calculateCateringScenario(config, 'custom', 'จำนวนแขกที่กรอกเอง', config.customGuestCount);

  const scenarios: Record<CateringGuestBasis, CateringScenarioResult> = {
    attending,
    invited,
    custom,
  };

  return {
    counts,
    scenarios,
    activeScenario: scenarios[config.guestBasis] ?? attending,
  };
}

// ============================================================================
// 4. Two-Party Cost Summary (สรุปค่าใช้จ่ายสองฝ่าย)
// ============================================================================

export function derivePartyNames(
  wedding: Pick<WeddingDoc, 'coupleNames' | 'party1Name' | 'party2Name'>
): { party1Name: string; party2Name: string } {
  const explicit1 = (wedding.party1Name || '').trim();
  const explicit2 = (wedding.party2Name || '').trim();
  if (explicit1 && explicit2) {
    return { party1Name: explicit1, party2Name: explicit2 };
  }

  const raw = (wedding.coupleNames || '').trim();
  if (raw) {
    const parts = raw
      .split(/\s*(?:&|และ|\/|\+|,|–|—|-)\s*/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length >= 2) {
      return {
        party1Name: explicit1 || parts[0],
        party2Name: explicit2 || parts[1],
      };
    }
  }

  return {
    party1Name: explicit1 || 'ฝ่ายที่ 1',
    party2Name: explicit2 || 'ฝ่ายที่ 2',
  };
}

export function clampSplitPct(value: number | null | undefined, fallback = 50): number {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return fallback;
  return Math.max(0, Math.min(100, Number(value)));
}

export function inferBudgetPayerType(
  payerType: BudgetPayerType | undefined,
  payerText: string,
  party1Name: string,
  party2Name: string
): BudgetPayerType {
  if (payerType === 'party1' || payerType === 'party2' || payerType === 'joint' || payerType === 'sponsor') {
    return payerType;
  }
  const norm = (payerText || '').trim().toLowerCase();
  if (!norm) return 'joint';
  if (norm === party1Name.trim().toLowerCase() || norm.includes('ฝ่ายที่ 1')) return 'party1';
  if (norm === party2Name.trim().toLowerCase() || norm.includes('ฝ่ายที่ 2')) return 'party2';
  if (
    norm.includes('ผู้ใหญ่') ||
    norm.includes('สนับสนุน') ||
    norm.includes('คุณพ่อ') ||
    norm.includes('คุณแม่') ||
    norm.includes('ครอบครัว')
  ) {
    return 'sponsor';
  }
  return 'joint';
}

export function getPayerDisplayLabel(
  payerType: BudgetPayerType,
  payerDetail: string,
  party1Name: string,
  party2Name: string
): string {
  if (payerType === 'party1') return party1Name;
  if (payerType === 'party2') return party2Name;
  if (payerType === 'joint') return 'กองกลาง';
  return payerDetail.trim() ? `ผู้ใหญ่/ผู้สนับสนุน (${payerDetail.trim()})` : 'ผู้ใหญ่/ผู้สนับสนุน';
}

export interface TwoPartyAuditRow {
  budgetItemId: string;
  category: string;
  title: string;
  paymentStatus: 'unpaid' | 'partial' | 'paid';
  paidAmount: number;
  expectedUnpaidAmount: number;
  payerType: BudgetPayerType;
  payerLabel: string;
  payerDetail: string;
  splitParty1Pct: number;
  splitParty2Pct: number;
  splitSource: 'item' | 'category' | 'default';
  includedInSettlement: boolean;
  party1Paid: number;
  party2Paid: number;
  jointPaid: number;
  sponsorPaid: number;
  party1ShouldPay: number;
  party2ShouldPay: number;
  expectedParty1Unpaid: number;
  expectedParty2Unpaid: number;
  expectedJointUnpaid: number;
  expectedSponsorUnpaid: number;
}

export interface TwoPartySettlementSummary {
  party1Name: string;
  party2Name: string;
  defaultSplitParty1Pct: number;
  // Paid totals (strictly from paid amounts)
  party1Paid: number;
  party2Paid: number;
  settlementPoolPaid: number;
  party1ShouldPay: number;
  party2ShouldPay: number;
  party1Diff: number; // positive = overpaid (should receive), negative = underpaid (should transfer)
  party2Diff: number;
  transferFrom: string | null;
  transferTo: string | null;
  transferAmount: number;
  // Excluded from settlement, displayed separately
  jointPaid: number;
  sponsorPaid: number;
  sponsorsBreakdown: { name: string; paidAmount: number; expectedUnpaidAmount: number }[];
  // Expected unpaid totals (separate from settlement!)
  totalExpectedUnpaid: number;
  expectedParty1Unpaid: number;
  expectedParty2Unpaid: number;
  expectedJointUnpaid: number;
  expectedSponsorUnpaid: number;
  rows: TwoPartyAuditRow[];
}

export function computeTwoPartySummary(
  budgetItems: BudgetItem[],
  wedding: Pick<WeddingDoc, 'coupleNames' | 'party1Name' | 'party2Name' | 'defaultSplitParty1Pct' | 'categorySplitOverrides'>
): TwoPartySettlementSummary {
  const { party1Name, party2Name } = derivePartyNames(wedding);
  const defaultSplitParty1Pct = clampSplitPct(wedding.defaultSplitParty1Pct, 50);
  const categoryOverrides = wedding.categorySplitOverrides || {};

  let party1Paid = 0;
  let party2Paid = 0;
  let party1ShouldPay = 0;
  let party2ShouldPay = 0;
  let jointPaid = 0;
  let sponsorPaid = 0;

  let totalExpectedUnpaid = 0;
  let expectedParty1Unpaid = 0;
  let expectedParty2Unpaid = 0;
  let expectedJointUnpaid = 0;
  let expectedSponsorUnpaid = 0;

  const sponsorMap = new Map<string, { paidAmount: number; expectedUnpaidAmount: number }>();
  const rows: TwoPartyAuditRow[] = [];

  for (const item of budgetItems) {
    // Resolve split ratio (item override > category override > global default)
    let splitParty1Pct = defaultSplitParty1Pct;
    let splitSource: 'item' | 'category' | 'default' = 'default';
    if (item.splitParty1Pct !== null && item.splitParty1Pct !== undefined && Number.isFinite(Number(item.splitParty1Pct))) {
      splitParty1Pct = clampSplitPct(item.splitParty1Pct, defaultSplitParty1Pct);
      splitSource = 'item';
    } else if (
      categoryOverrides[item.category] !== undefined &&
      Number.isFinite(Number(categoryOverrides[item.category]))
    ) {
      splitParty1Pct = clampSplitPct(categoryOverrides[item.category], defaultSplitParty1Pct);
      splitSource = 'category';
    }
    const splitParty2Pct = 100 - splitParty1Pct;

    const itemPayerType = inferBudgetPayerType(item.payerType, item.payer, party1Name, party2Name);
    const itemPayerDetail =
      (item.payerDetail || '').trim() ||
      (itemPayerType === 'sponsor' ? item.payer.trim() || 'ผู้ใหญ่/ผู้สนับสนุน' : '');

    // Calculate paid and expected unpaid cleanly (supporting installments with optional per-installment payer!)
    let rowParty1Paid = 0;
    let rowParty2Paid = 0;
    let rowJointPaid = 0;
    let rowSponsorPaid = 0;
    let rowPaidTotal = 0;
    let rowExpectedUnpaid = 0;
    let rowExpP1Unpaid = 0;
    let rowExpP2Unpaid = 0;
    let rowExpJointUnpaid = 0;
    let rowExpSponsorUnpaid = 0;

    if (item.installments && item.installments.length > 0) {
      let instSumAll = 0;
      for (const inst of item.installments) {
        const amt = Math.max(0, Number(inst.amount) || 0);
        instSumAll += amt;
        const instPayerType =
          inst.payerType ||
          (inst.payer ? inferBudgetPayerType(undefined, inst.payer, party1Name, party2Name) : itemPayerType);
        const instSponsorName =
          (inst.payerDetail || '').trim() ||
          (instPayerType === 'sponsor' ? (inst.payer || itemPayerDetail || 'ผู้ใหญ่/ผู้สนับสนุน').trim() : '');

        if (inst.paid) {
          rowPaidTotal += amt;
          if (instPayerType === 'party1') rowParty1Paid += amt;
          else if (instPayerType === 'party2') rowParty2Paid += amt;
          else if (instPayerType === 'joint') rowJointPaid += amt;
          else {
            rowSponsorPaid += amt;
            const cur = sponsorMap.get(instSponsorName) ?? { paidAmount: 0, expectedUnpaidAmount: 0 };
            cur.paidAmount += amt;
            sponsorMap.set(instSponsorName, cur);
          }
        } else if (amt > 0) {
          rowExpectedUnpaid += amt;
          if (instPayerType === 'joint') rowExpJointUnpaid += amt;
          else if (instPayerType === 'sponsor') {
            rowExpSponsorUnpaid += amt;
            const cur = sponsorMap.get(instSponsorName) ?? { paidAmount: 0, expectedUnpaidAmount: 0 };
            cur.expectedUnpaidAmount += amt;
            sponsorMap.set(instSponsorName, cur);
          } else {
            rowExpP1Unpaid += amt * (splitParty1Pct / 100);
            rowExpP2Unpaid += amt * (splitParty2Pct / 100);
          }
        }
      }

      // If actual/estimated exceeds total installments, add remainder as expected unpaid
      const targetTotal = Math.max(Number(item.actualAmount) || 0, Number(item.estimatedAmount) || 0);
      const extraUnpaid = Math.max(0, targetTotal - instSumAll);
      if (extraUnpaid > 0) {
        rowExpectedUnpaid += extraUnpaid;
        if (itemPayerType === 'joint') rowExpJointUnpaid += extraUnpaid;
        else if (itemPayerType === 'sponsor') {
          rowExpSponsorUnpaid += extraUnpaid;
          const sName = itemPayerDetail || 'ผู้ใหญ่/ผู้สนับสนุน';
          const cur = sponsorMap.get(sName) ?? { paidAmount: 0, expectedUnpaidAmount: 0 };
          cur.expectedUnpaidAmount += extraUnpaid;
          sponsorMap.set(sName, cur);
        } else {
          rowExpP1Unpaid += extraUnpaid * (splitParty1Pct / 100);
          rowExpP2Unpaid += extraUnpaid * (splitParty2Pct / 100);
        }
      }
    } else {
      const paid = Math.max(0, Number(item.paidAmount) || 0);
      const targetTotal =
        (Number(item.actualAmount) || 0) > 0
          ? Math.max(0, Number(item.actualAmount) || 0)
          : Math.max(0, Number(item.estimatedAmount) || 0);
      const unpaid = Math.max(0, targetTotal - paid);

      rowPaidTotal = paid;
      rowExpectedUnpaid = unpaid;

      if (paid > 0) {
        if (itemPayerType === 'party1') rowParty1Paid = paid;
        else if (itemPayerType === 'party2') rowParty2Paid = paid;
        else if (itemPayerType === 'joint') rowJointPaid = paid;
        else {
          rowSponsorPaid = paid;
          const sName = itemPayerDetail || 'ผู้ใหญ่/ผู้สนับสนุน';
          const cur = sponsorMap.get(sName) ?? { paidAmount: 0, expectedUnpaidAmount: 0 };
          cur.paidAmount += paid;
          sponsorMap.set(sName, cur);
        }
      }

      if (unpaid > 0) {
        if (itemPayerType === 'joint') rowExpJointUnpaid = unpaid;
        else if (itemPayerType === 'sponsor') {
          rowExpSponsorUnpaid = unpaid;
          const sName = itemPayerDetail || 'ผู้ใหญ่/ผู้สนับสนุน';
          const cur = sponsorMap.get(sName) ?? { paidAmount: 0, expectedUnpaidAmount: 0 };
          cur.expectedUnpaidAmount += unpaid;
          sponsorMap.set(sName, cur);
        } else {
          rowExpP1Unpaid = unpaid * (splitParty1Pct / 100);
          rowExpP2Unpaid = unpaid * (splitParty2Pct / 100);
        }
      }
    }

    // Settlement ONLY includes paid amounts paid by party1 or party2 (joint & sponsor excluded!)
    const rowSettlementPool = rowParty1Paid + rowParty2Paid;
    const rowParty1ShouldPay = rowSettlementPool * (splitParty1Pct / 100);
    const rowParty2ShouldPay = rowSettlementPool * (splitParty2Pct / 100);

    party1Paid += rowParty1Paid;
    party2Paid += rowParty2Paid;
    party1ShouldPay += rowParty1ShouldPay;
    party2ShouldPay += rowParty2ShouldPay;
    jointPaid += rowJointPaid;
    sponsorPaid += rowSponsorPaid;

    totalExpectedUnpaid += rowExpectedUnpaid;
    expectedParty1Unpaid += rowExpP1Unpaid;
    expectedParty2Unpaid += rowExpP2Unpaid;
    expectedJointUnpaid += rowExpJointUnpaid;
    expectedSponsorUnpaid += rowExpSponsorUnpaid;

    const paymentStatus: TwoPartyAuditRow['paymentStatus'] =
      rowPaidTotal <= 0 ? 'unpaid' : rowExpectedUnpaid > 0 ? 'partial' : 'paid';

    rows.push({
      budgetItemId: item.id,
      category: item.category,
      title: item.title,
      paymentStatus,
      paidAmount: rowPaidTotal,
      expectedUnpaidAmount: rowExpectedUnpaid,
      payerType: itemPayerType,
      payerLabel: getPayerDisplayLabel(itemPayerType, itemPayerDetail, party1Name, party2Name),
      payerDetail: itemPayerDetail,
      splitParty1Pct,
      splitParty2Pct,
      splitSource,
      includedInSettlement: rowSettlementPool > 0,
      party1Paid: rowParty1Paid,
      party2Paid: rowParty2Paid,
      jointPaid: rowJointPaid,
      sponsorPaid: rowSponsorPaid,
      party1ShouldPay: rowParty1ShouldPay,
      party2ShouldPay: rowParty2ShouldPay,
      expectedParty1Unpaid: rowExpP1Unpaid,
      expectedParty2Unpaid: rowExpP2Unpaid,
      expectedJointUnpaid: rowExpJointUnpaid,
      expectedSponsorUnpaid: rowExpSponsorUnpaid,
    });
  }

  const settlementPoolPaid = party1Paid + party2Paid;
  const party1Diff = party1Paid - party1ShouldPay;
  const party2Diff = party2Paid - party2ShouldPay;
  const transferAmount = Math.abs(party1Diff) < 0.01 ? 0 : Math.abs(party1Diff);
  let transferFrom: string | null = null;
  let transferTo: string | null = null;
  if (transferAmount > 0) {
    if (party1Diff > 0) {
      transferFrom = party2Name;
      transferTo = party1Name;
    } else {
      transferFrom = party1Name;
      transferTo = party2Name;
    }
  }

  return {
    party1Name,
    party2Name,
    defaultSplitParty1Pct,
    party1Paid,
    party2Paid,
    settlementPoolPaid,
    party1ShouldPay,
    party2ShouldPay,
    party1Diff,
    party2Diff,
    transferFrom,
    transferTo,
    transferAmount,
    jointPaid,
    sponsorPaid,
    sponsorsBreakdown: Array.from(sponsorMap.entries()).map(([name, vals]) => ({
      name,
      ...vals,
    })),
    totalExpectedUnpaid,
    expectedParty1Unpaid,
    expectedParty2Unpaid,
    expectedJointUnpaid,
    expectedSponsorUnpaid,
    rows,
  };
}
