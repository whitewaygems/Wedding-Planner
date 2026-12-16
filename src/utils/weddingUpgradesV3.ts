import {
  BudgetItem,
  DecisionCategory,
  DecisionImpact,
  DecisionItem,
  DecisionStatus,
  EmergencyKitItem,
  FontScale,
  GiftCountBasis,
  GiftTrackerItem,
  GuestItem,
  NavSection,
  TaskItem,
} from '../types/wedding';
import { daysUntilDate, getGuestSeatCount } from './thaiFormat';

// ================= Feature #3: Pending Decisions =================
export const DECISION_CATEGORIES: DecisionCategory[] = [
  'สถานที่',
  'อาหาร',
  'สินสอด',
  'พิธี',
  'แขก',
  'ผู้ให้บริการ',
  'อื่น ๆ',
];

export const DECISION_IMPACTS: DecisionImpact[] = ['งบ', 'วันงาน', 'รายชื่อแขก'];

export const DECISION_STATUS_LABELS: Record<DecisionStatus, string> = {
  not_started: 'ยังไม่เริ่ม',
  waiting: 'รอคำตอบ',
  decided: 'ตัดสินใจแล้ว',
  cancelled: 'ยกเลิก',
};

export interface DecisionsSummary {
  total: number;
  openCount: number;
  waitingCount: number;
  decidedCount: number;
  overdueCount: number;
  dueSoonCount: number;
  urgentItems: DecisionItem[];
}

export function summarizeDecisions(
  decisions: DecisionItem[],
  now: Date = new Date()
): DecisionsSummary {
  const open = decisions.filter((d) => d.status === 'not_started' || d.status === 'waiting');
  const waiting = decisions.filter((d) => d.status === 'waiting');
  const decided = decisions.filter((d) => d.status === 'decided');

  let overdueCount = 0;
  let dueSoonCount = 0;
  const urgentItems: DecisionItem[] = [];

  for (const item of open) {
    if (!item.dueDate) continue;
    const diff = daysUntilDate(item.dueDate, now);
    if (diff === null) continue;
    if (diff < 0) {
      overdueCount += 1;
      urgentItems.push(item);
    } else if (diff <= 7) {
      dueSoonCount += 1;
      urgentItems.push(item);
    }
  }

  urgentItems.sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));

  return {
    total: decisions.length,
    openCount: open.length,
    waitingCount: waiting.length,
    decidedCount: decided.length,
    overdueCount,
    dueSoonCount,
    urgentItems,
  };
}

export function buildFollowUpTaskFromDecision(
  decision: DecisionItem
): Omit<TaskItem, 'id' | 'createdAt' | 'updatedAt'> {
  return {
    title: `ดำเนินการตามข้อสรุป: ${decision.title}`.slice(0, 240),
    phase: '1m',
    dueDate: decision.dueDate || '',
    assignee: decision.owner || 'คู่บ่าวสาว',
    status: 'todo',
    priority: decision.priority,
    notes: [
      decision.resolutionSummary ? `ข้อสรุป: ${decision.resolutionSummary}` : '',
      decision.decidedBy ? `ผู้ตัดสินใจ: ${decision.decidedBy}` : '',
    ]
      .filter(Boolean)
      .join(' · ')
      .slice(0, 1500),
  };
}

export function buildFollowUpBudgetFromDecision(
  decision: DecisionItem,
  estimatedCost: number
): Omit<BudgetItem, 'id' | 'createdAt' | 'updatedAt'> {
  const categoryMap: Record<DecisionCategory, BudgetItem['category']> = {
    สถานที่: 'สถานที่',
    อาหาร: 'อาหาร',
    สินสอด: 'สินสอด',
    พิธี: 'ของในพิธี',
    แขก: 'การ์ด',
    ผู้ให้บริการ: 'ตกแต่ง',
    'อื่น ๆ': 'เงินสำรอง',
  };
  const amt = Math.max(0, Math.round(Number(estimatedCost) || 0));
  return {
    category: categoryMap[decision.category] || 'เงินสำรอง',
    title: decision.title.slice(0, 200),
    estimatedAmount: amt,
    actualAmount: amt,
    paidAmount: 0,
    payer: 'กองกลาง',
    payerType: 'joint',
    payerDetail: '',
    splitParty1Pct: null,
    dueDate: '',
    vendorName: '',
    notes: `จากข้อสรุปรอตัดสินใจ: ${decision.resolutionSummary}`.slice(0, 1000),
    installments: [],
  };
}

// ================= Feature #4: Emergency Kit =================
export const EMERGENCY_KIT_DEFAULT_CATEGORIES: string[] = [
  'เย็บซ่อมชุด',
  'ความงาม',
  'สุขภาพ',
  'ไฟฟ้า',
  'ของใช้ทั่วไป',
  'เอกสาร/ซอง',
];

export const EMERGENCY_KIT_TEMPLATE_ITEMS: { category: string; name: string }[] = [
  // เย็บซ่อมชุด
  { category: 'เย็บซ่อมชุด', name: 'เข็มเย็บผ้า' },
  { category: 'เย็บซ่อมชุด', name: 'ด้ายสีขาว/ครีม/ดำ' },
  { category: 'เย็บซ่อมชุด', name: 'เข็มกลัดซ่อนปลายหลายขนาด' },
  { category: 'เย็บซ่อมชุด', name: 'กาวติดผ้า / เทปกันโป๊' },
  // ความงาม
  { category: 'ความงาม', name: 'แป้งพัฟ' },
  { category: 'ความงาม', name: 'ลิปสติกสำรอง' },
  { category: 'ความงาม', name: 'ยาทาเล็บใส (กันถุงน่องรัน/ซ่อมเล็บ)' },
  { category: 'ความงาม', name: 'หวี / แปรงผม' },
  { category: 'ความงาม', name: 'ยางรัดผมและกิ๊บดำ' },
  { category: 'ความงาม', name: 'กระดาษซับมัน' },
  // สุขภาพ
  { category: 'สุขภาพ', name: 'พลาสเตอร์ปิดแผล / กันรองเท้ากัด' },
  { category: 'สุขภาพ', name: 'ยาแก้ปวด' },
  { category: 'สุขภาพ', name: 'ยาแก้ท้องเสีย / เกลือแร่' },
  { category: 'สุขภาพ', name: 'ยาแก้แพ้' },
  { category: 'สุขภาพ', name: 'ยาประจำตัวของบ่าวสาวและผู้ใหญ่' },
  // ไฟฟ้า
  { category: 'ไฟฟ้า', name: 'สายชาร์จและหัวชาร์จมือถือ' },
  { category: 'ไฟฟ้า', name: 'พาวเวอร์แบงก์ (ชาร์จเต็ม)' },
  // ของใช้ทั่วไป
  { category: 'ของใช้ทั่วไป', name: 'ผ้าเช็ดหน้า' },
  { category: 'ของใช้ทั่วไป', name: 'กระดาษทิชชู่และทิชชู่เปียก' },
  { category: 'ของใช้ทั่วไป', name: 'ถุงขยะขนาดกลาง' },
  { category: 'ของใช้ทั่วไป', name: 'ร่ม (เผื่อฝน/กันแดด)' },
  { category: 'ของใช้ทั่วไป', name: 'พัดมือถือ / พัดลมจิ๋ว' },
  { category: 'ของใช้ทั่วไป', name: 'ปากกาและเมจิกเขียนซอง' },
  // เอกสาร/ซอง
  { category: 'เอกสาร/ซอง', name: 'ซองเปล่าสำรอง' },
  { category: 'เอกสาร/ซอง', name: 'เงินสดย่อย (แบงก์ 20 / 100)' },
];

export function summarizeEmergencyKit(items: EmergencyKitItem[]) {
  const total = items.length;
  const prepared = items.filter((i) => i.prepared).length;
  const missingHolder = items.filter((i) => !i.holder.trim()).length;
  return {
    total,
    prepared,
    remaining: total - prepared,
    missingHolder,
    pct: total > 0 ? Math.round((prepared / total) * 100) : 0,
  };
}

// ================= Feature #5: Mobile Wedding Day Mode & Font Scale =================
export const FONT_SCALE_OPTIONS: { id: FontScale; label: string; rootPct: number }[] = [
  { id: 'sm', label: 'เล็ก', rootPct: 92 },
  { id: 'md', label: 'กลาง', rootPct: 100 },
  { id: 'lg', label: 'ใหญ่', rootPct: 112 },
  { id: 'xl', label: 'ใหญ่มาก', rootPct: 124 },
];

export const WEDDING_DAY_MODE_SECTIONS: NavSection[] = [
  'wedding-day',
  'auspicious',
  'morning-prep',
  'helpers',
  'emergency-kit',
  'budget',
];

// ================= Feature #6: Invitations & Favors Tracker =================
export const GIFT_COUNT_BASIS_LABELS: Record<GiftCountBasis, string> = {
  families: 'นับตามครอบครัว/บ้าน (เหมาะกับการ์ด)',
  heads_attending: 'นับตามแขกที่ตอบรับร่วมงาน (รวมผู้ติดตาม)',
  heads_all: 'นับตามแขกทั้งหมดที่เชิญ (รวมผู้ติดตาม)',
  guests_primary: 'นับตามรายชื่อแขกหลัก (1 ชื่อ = 1 ชิ้น)',
};

export function computeEstimatedNeededQty(guests: GuestItem[], basis: GiftCountBasis): number {
  const activeGuests = guests.filter((g) => g.rsvpStatus !== 'declined');
  if (basis === 'families') {
    const familyKeys = new Set<string>();
    let individualCount = 0;
    for (const g of activeGuests) {
      const fam = (g.familyName || '').trim().toLowerCase();
      if (fam) {
        familyKeys.add(fam);
      } else {
        individualCount += 1;
      }
    }
    return familyKeys.size + individualCount;
  }
  if (basis === 'heads_attending') {
    return guests
      .filter((g) => g.rsvpStatus === 'attending')
      .reduce((sum, g) => sum + getGuestSeatCount(g), 0);
  }
  if (basis === 'heads_all') {
    return activeGuests.reduce((sum, g) => sum + getGuestSeatCount(g), 0);
  }
  // guests_primary
  return activeGuests.filter((g) => g.tier !== 'waitlist').length;
}

export interface GiftTrackerMetrics {
  remainingQty: number;
  pendingReceiveQty: number;
  totalCost: number;
  estimatedNeeded: number;
  shortfallQty: number;
  isShortfall: boolean;
}

export function computeGiftTrackerMetrics(
  item: GiftTrackerItem,
  guests: GuestItem[]
): GiftTrackerMetrics {
  const ordered = Math.max(0, Number(item.orderedQty) || 0);
  const received = Math.max(0, Number(item.receivedQty) || 0);
  const distributed = Math.max(0, Number(item.distributedQty) || 0);
  const unitPrice = Math.max(0, Number(item.unitPrice) || 0);

  const remainingQty = Math.max(0, received - distributed);
  const pendingReceiveQty = Math.max(0, ordered - received);
  const totalCost = Math.round(ordered * unitPrice);
  const estimatedNeeded = computeEstimatedNeededQty(guests, item.countBasis);
  const shortfallQty = Math.max(0, estimatedNeeded - ordered);

  return {
    remainingQty,
    pendingReceiveQty,
    totalCost,
    estimatedNeeded,
    shortfallQty,
    isShortfall: estimatedNeeded > 0 && ordered < estimatedNeeded,
  };
}

export function findDuplicateGiftBudgetItem(
  item: GiftTrackerItem,
  budgetItems: BudgetItem[]
): BudgetItem | null {
  if (item.budgetSyncedId) {
    const exact = budgetItems.find((b) => b.id === item.budgetSyncedId);
    if (exact) return exact;
  }
  const targetCat: BudgetItem['category'] =
    item.kind === 'invitation_card' ? 'การ์ด' : 'ของชำร่วย';
  const normName = item.name.trim().toLowerCase();
  return (
    budgetItems.find(
      (b) =>
        b.category === targetCat &&
        (b.title.trim().toLowerCase().includes(normName) ||
          normName.includes(b.title.trim().toLowerCase()))
    ) || null
  );
}
