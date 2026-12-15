import {
  BudgetCategory,
  BudgetItem,
  GuestItem,
  OutboundEnvelopeItem,
  SeatingTable,
  TaskItem,
  TASK_PHASES,
} from '../types/wedding';

const THAI_MONTHS_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

const THAI_MONTHS_LONG = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

const EN_MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function formatBaht(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const sign = safe < 0 ? '-' : '';
  return `${sign}฿${Math.abs(safe).toLocaleString('en-US')}`;
}

export function toBuddhistYear(ceYear: number): number {
  return ceYear + 543;
}

export function parseIsoDate(dateStr: string | null | undefined): Date | null {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return new Date(year, month - 1, day);
}

export function formatThaiDate(dateStr: string | null | undefined, longMonth = false): string {
  const date = parseIsoDate(dateStr);
  if (!date) return 'ยังไม่กำหนดวัน';
  const day = date.getDate();
  const monthLabel = longMonth ? THAI_MONTHS_LONG[date.getMonth()] : THAI_MONTHS_SHORT[date.getMonth()];
  const beYear = toBuddhistYear(date.getFullYear());
  return `${day} ${monthLabel} ${beYear}`;
}

export function formatEnglishDate(dateStr: string | null | undefined): string {
  const date = parseIsoDate(dateStr);
  if (!date) return 'Date to be announced';
  return `${EN_MONTHS_LONG[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

export function formatThaiDateWithWeekday(dateStr: string | null | undefined): string {
  const date = parseIsoDate(dateStr);
  if (!date) return 'ยังไม่กำหนดวัน';
  const weekdays = ['วันอาทิตย์', 'วันจันทร์', 'วันอังคาร', 'วันพุธ', 'วันพฤหัสบดี', 'วันศุกร์', 'วันเสาร์'];
  return `${weekdays[date.getDay()]}ที่ ${formatThaiDate(dateStr, true)}`;
}

export function daysUntilDate(dateStr: string | null | undefined, referenceDate = new Date()): number | null {
  const target = parseIsoDate(dateStr);
  if (!target) return null;
  const startOfRef = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  const diffMs = target.getTime() - startOfRef.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeDueDateFromWedding(
  weddingDate: string,
  monthsBefore: number,
  referenceDate = new Date()
): string {
  const wDate = parseIsoDate(weddingDate);
  if (!wDate) return '';
  const due = new Date(wDate.getTime());
  if (monthsBefore >= 1) {
    due.setDate(due.getDate() - Math.round(monthsBefore * 30));
  } else if (monthsBefore === 0.5) {
    due.setDate(due.getDate() - 14);
  } else if (monthsBefore === 0.25) {
    due.setDate(due.getDate() - 7);
  } else if (monthsBefore < 0) {
    due.setDate(due.getDate() + 14);
  }
  const today = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  if (monthsBefore > 0 && due.getTime() < today.getTime()) {
    const urgent = new Date(today.getTime());
    urgent.setDate(urgent.getDate() + 3);
    const clamped = urgent.getTime() > wDate.getTime() ? wDate : urgent;
    return toIsoDate(clamped);
  }
  return toIsoDate(due);
}

export function isTaskUrgent(task: TaskItem, weddingDate: string, referenceDate = new Date()): boolean {
  if (task.status === 'done') return false;
  const dDue = daysUntilDate(task.dueDate, referenceDate);
  if (dDue !== null && dDue <= 14) return true;
  const dWedding = daysUntilDate(weddingDate, referenceDate);
  if (dWedding !== null && dWedding >= 0) {
    if (task.priority === 'high' && dWedding <= 90) return true;
    const phaseInfo = TASK_PHASES.find((p) => p.id === task.phase);
    if (phaseInfo && phaseInfo.monthsBefore > 0 && dWedding < phaseInfo.monthsBefore * 30) {
      return true;
    }
  }
  return false;
}

export function sortTasksByUrgency(
  tasks: TaskItem[],
  weddingDate: string,
  referenceDate = new Date()
): TaskItem[] {
  const phaseIndex = new Map(TASK_PHASES.map((p, idx) => [p.id, idx]));
  const priorityScore = { high: 0, medium: 1, low: 2 };

  return [...tasks].sort((a, b) => {
    if (a.status === 'done' && b.status !== 'done') return 1;
    if (a.status !== 'done' && b.status === 'done') return -1;

    const aUrgent = isTaskUrgent(a, weddingDate, referenceDate);
    const bUrgent = isTaskUrgent(b, weddingDate, referenceDate);
    if (aUrgent && !bUrgent) return -1;
    if (!aUrgent && bUrgent) return 1;

    if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
      return a.dueDate.localeCompare(b.dueDate);
    }
    if (a.dueDate && !b.dueDate) return -1;
    if (!a.dueDate && b.dueDate) return 1;

    if (priorityScore[a.priority] !== priorityScore[b.priority]) {
      return priorityScore[a.priority] - priorityScore[b.priority];
    }

    return (phaseIndex.get(a.phase) ?? 99) - (phaseIndex.get(b.phase) ?? 99);
  });
}

export interface BudgetSummary {
  totalPlanned: number;
  totalEstimated: number;
  totalActual: number;
  totalPaid: number;
  totalRemainingToPay: number;
  remainingBudget: number;
  isOverBudget: boolean;
  overBudgetAmount: number;
  usagePercent: number;
  envelopesTotalIncluded: number;
  skippedDuplicateCategoryAmount: number;
  byCategory: {
    category: BudgetCategory;
    estimated: number;
    actual: number;
    paid: number;
    overCategory: boolean;
  }[];
  upcomingInstallments: {
    budgetItemId: string;
    itemTitle: string;
    category: BudgetCategory;
    installmentId: string;
    label: string;
    amount: number;
    dueDate: string;
    payer: string;
    daysLeft: number | null;
  }[];
}

export function computeBudgetSummary(
  items: BudgetItem[],
  totalBudget: number,
  referenceDate = new Date(),
  outboundEnvelopes: OutboundEnvelopeItem[] = []
): BudgetSummary {
  let totalEstimated = 0;
  let totalActual = 0;
  let totalPaid = 0;
  let skippedDuplicateCategoryAmount = 0;

  const hasOutboundEnvelopes = outboundEnvelopes.length > 0;
  const catMap = new Map<BudgetCategory, { estimated: number; actual: number; paid: number }>();
  const upcomingInstallments: BudgetSummary['upcomingInstallments'] = [];

  for (const item of items) {
    const est = Math.max(0, Number(item.estimatedAmount) || 0);
    const act = Math.max(0, Number(item.actualAmount) || 0);
    const paidFromInstallments = (item.installments || []).reduce(
      (sum, inst) => sum + (inst.paid ? Math.max(0, Number(inst.amount) || 0) : 0),
      0
    );
    const paid =
      (item.installments || []).length > 0 ? paidFromInstallments : Math.max(0, Number(item.paidAmount) || 0);

    // Prevent double counting manual items in 'ซองและค่าตอบแทน' when outbound envelopes exist
    if (hasOutboundEnvelopes && item.category === 'ซองและค่าตอบแทน') {
      skippedDuplicateCategoryAmount += Math.max(act, est, paid);
      continue;
    }

    totalEstimated += est;
    totalActual += act;
    totalPaid += paid;

    const current = catMap.get(item.category) ?? { estimated: 0, actual: 0, paid: 0 };
    current.estimated += est;
    current.actual += act;
    current.paid += paid;
    catMap.set(item.category, current);

    if ((item.installments || []).length > 0) {
      for (const inst of item.installments) {
        if (!inst.paid && inst.amount > 0) {
          upcomingInstallments.push({
            budgetItemId: item.id,
            itemTitle: item.title,
            category: item.category,
            installmentId: inst.id,
            label: inst.label,
            amount: inst.amount,
            dueDate: inst.dueDate,
            payer: inst.payer || item.payer,
            daysLeft: daysUntilDate(inst.dueDate, referenceDate),
          });
        }
      }
    } else if (act > paid) {
      upcomingInstallments.push({
        budgetItemId: item.id,
        itemTitle: item.title,
        category: item.category,
        installmentId: `${item.id}-balance`,
        label: 'ยอดคงเหลือ',
        amount: act - paid,
        dueDate: item.dueDate,
        payer: item.payer,
        daysLeft: daysUntilDate(item.dueDate, referenceDate),
      });
    }
  }

  let envelopesTotalIncluded = 0;
  if (hasOutboundEnvelopes) {
    let envPaid = 0;
    for (const env of outboundEnvelopes) {
      const qty = Math.max(0, Math.floor(Number(env.quantity) || 0));
      const amt = Math.max(0, Number(env.amountPerEnvelope) || 0);
      const total = qty * amt;
      envelopesTotalIncluded += total;
      if (env.status === 'handed') {
        envPaid += total;
      }
    }
    totalEstimated += envelopesTotalIncluded;
    totalActual += envelopesTotalIncluded;
    totalPaid += envPaid;

    const envCat = catMap.get('ซองและค่าตอบแทน') ?? { estimated: 0, actual: 0, paid: 0 };
    envCat.estimated += envelopesTotalIncluded;
    envCat.actual += envelopesTotalIncluded;
    envCat.paid += envPaid;
    catMap.set('ซองและค่าตอบแทน', envCat);
  }

  upcomingInstallments.sort((a, b) => {
    if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
    if (a.dueDate) return -1;
    if (b.dueDate) return 1;
    return 0;
  });

  const effectiveTotalSpent = totalActual > 0 ? totalActual : totalPaid;
  const totalPlanned = Math.max(0, Number(totalBudget) || 0);
  const remainingBudget = totalPlanned - effectiveTotalSpent;
  const isOverBudget = totalPlanned > 0 && effectiveTotalSpent > totalPlanned;
  const overBudgetAmount = isOverBudget ? effectiveTotalSpent - totalPlanned : 0;
  const usagePercent = totalPlanned > 0 ? Math.round((effectiveTotalSpent / totalPlanned) * 100) : 0;

  const byCategory = Array.from(catMap.entries()).map(([category, vals]) => ({
    category,
    estimated: vals.estimated,
    actual: vals.actual,
    paid: vals.paid,
    overCategory: vals.estimated > 0 && vals.actual > vals.estimated,
  }));

  return {
    totalPlanned,
    totalEstimated,
    totalActual,
    totalPaid,
    totalRemainingToPay: Math.max(0, totalActual - totalPaid),
    remainingBudget,
    isOverBudget,
    overBudgetAmount,
    usagePercent,
    envelopesTotalIncluded,
    skippedDuplicateCategoryAmount,
    byCategory,
    upcomingInstallments,
  };
}

export function getGuestSeatCount(guest: Pick<GuestItem, 'companions' | 'childrenCount'>): number {
  return (
    1 +
    Math.max(0, Math.floor(Number(guest.companions) || 0)) +
    Math.max(0, Math.floor(Number(guest.childrenCount) || 0))
  );
}

export function computeGuestSummary(guests: GuestItem[]) {
  let totalInvitedHeads = 0;
  let attendingHeads = 0;
  let attendingChildren = 0;
  let declinedCount = 0;
  let pendingCount = 0;
  let primaryCount = 0;
  let waitlistCount = 0;
  let totalEnvelopes = 0;
  let giftCount = 0;

  for (const g of guests) {
    const seats = getGuestSeatCount(g);
    totalInvitedHeads += seats;
    if (g.tier === 'waitlist') waitlistCount += 1;
    else primaryCount += 1;

    if (g.rsvpStatus === 'attending') {
      attendingHeads += seats;
      attendingChildren += Math.max(0, Math.floor(Number(g.childrenCount) || 0));
    } else if (g.rsvpStatus === 'declined') {
      declinedCount += 1;
    } else {
      pendingCount += 1;
    }
    totalEnvelopes += Math.max(0, Number(g.envelopeAmount) || 0);
    if (g.giftDescription.trim()) giftCount += 1;
  }

  return {
    totalRecords: guests.length,
    totalInvitedHeads,
    attendingHeads,
    attendingChildren,
    declinedCount,
    pendingCount,
    primaryCount,
    waitlistCount,
    totalEnvelopes,
    giftCount,
  };
}

export function findDuplicateGuestGroups(guests: GuestItem[]): GuestItem[][] {
  const byKey = new Map<string, GuestItem[]>();
  for (const g of guests) {
    const normName = g.name.trim().toLowerCase().replace(/\s+/g, ' ');
    const normPhone = g.phone.replace(/\D/g, '');
    const key = normPhone.length >= 9 ? `phone:${normPhone}` : `name:${normName}`;
    if (!normName && !normPhone) continue;
    const list = byKey.get(key) ?? [];
    list.push(g);
    byKey.set(key, list);
  }
  return Array.from(byKey.values()).filter((group) => group.length > 1);
}

export function computeAutoSeatingAssignments(
  guests: GuestItem[],
  tables: SeatingTable[]
): { guestId: string; tableId: string }[] {
  const sortedTables = [...tables].sort((a, b) => a.order - b.order);
  if (sortedTables.length === 0) return [];

  // Track current occupancy from already assigned attending guests
  const remainingCap = new Map<string, number>();
  for (const t of sortedTables) {
    const used = guests
      .filter((g) => g.tableId === t.id && g.rsvpStatus === 'attending')
      .reduce((sum, g) => sum + getGuestSeatCount(g), 0);
    remainingCap.set(t.id, Math.max(0, t.capacity - used));
  }

  // Only auto-assign attending guests without a table, keeping same family/group adjacent
  const unassigned = guests
    .filter((g) => g.rsvpStatus === 'attending' && !g.tableId)
    .sort((a, b) => {
      const groupCmp = `${a.side}-${a.group}-${a.familyName}`.localeCompare(`${b.side}-${b.group}-${b.familyName}`);
      if (groupCmp !== 0) return groupCmp;
      return getGuestSeatCount(b) - getGuestSeatCount(a);
    });

  const assignments: { guestId: string; tableId: string }[] = [];

  for (const guest of unassigned) {
    const needed = getGuestSeatCount(guest);
    // Prefer table that can fit entire party
    let chosen = sortedTables.find((t) => (remainingCap.get(t.id) ?? 0) >= needed);
    if (!chosen) {
      // Fallback: table with most remaining seats > 0
      chosen = [...sortedTables]
        .filter((t) => (remainingCap.get(t.id) ?? 0) > 0)
        .sort((a, b) => (remainingCap.get(b.id) ?? 0) - (remainingCap.get(a.id) ?? 0))[0];
    }
    if (chosen) {
      assignments.push({ guestId: guest.id, tableId: chosen.id });
      remainingCap.set(chosen.id, Math.max(0, (remainingCap.get(chosen.id) ?? 0) - needed));
    }
  }

  return assignments;
}

export interface ParsedGuestRow {
  name: string;
  nickname: string;
  familyName: string;
  group: string;
  side: string;
  phone: string;
  companions: number;
  childrenCount: number;
  dietaryRestrictions: string;
  mailingAddress: string;
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseGuestsCsv(csvText: string): ParsedGuestRow[] {
  const cleaned = csvText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) return [];
  const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  const firstCols = splitCsvLine(lines[0]).map((c) => c.toLowerCase());
  const looksLikeHeader = firstCols.some((c) =>
    ['name', 'ชื่อ', 'ชื่อ-นามสกุล', 'ชื่อแขก', 'group', 'กลุ่ม', 'ครอบครัว'].includes(c)
  );

  const dataLines = looksLikeHeader ? lines.slice(1) : lines;
  const rows: ParsedGuestRow[] = [];

  for (const line of dataLines) {
    const cols = splitCsvLine(line);
    const name = (cols[0] ?? '').trim().slice(0, 160);
    if (!name) continue;
    const nickname = (cols[1] ?? '').trim().slice(0, 80);
    const group = (cols[2] ?? 'เพื่อน').trim().slice(0, 80) || 'เพื่อน';
    const side = (cols[3] ?? 'รวม').trim().slice(0, 80) || 'รวม';
    const phone = (cols[4] ?? '').trim().slice(0, 40);
    const compNum = Number.parseInt(cols[5] ?? '0', 10);
    const companions = Number.isFinite(compNum) && compNum >= 0 ? Math.min(compNum, 20) : 0;
    const dietaryRestrictions = (cols[6] ?? '').trim().slice(0, 300);
    const familyName = (cols[7] ?? '').trim().slice(0, 120);
    const childNum = Number.parseInt(cols[8] ?? '0', 10);
    const childrenCount = Number.isFinite(childNum) && childNum >= 0 ? Math.min(childNum, 15) : 0;
    const mailingAddress = (cols[9] ?? '').trim().slice(0, 300);
    rows.push({
      name,
      nickname,
      familyName,
      group,
      side,
      phone,
      companions,
      childrenCount,
      dietaryRestrictions,
      mailingAddress,
    });
  }

  return rows;
}

export function buildCsvContent(headers: string[], rows: (string | number | boolean)[][]): string {
  const escapeCell = (val: string | number | boolean) => {
    const str = String(val ?? '');
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const headerLine = headers.map(escapeCell).join(',');
  const bodyLines = rows.map((row) => row.map(escapeCell).join(','));
  return `\uFEFF${[headerLine, ...bodyLines].join('\r\n')}`;
}

export function downloadCsvFile(filename: string, headers: string[], rows: (string | number | boolean)[][]): void {
  const csv = buildCsvContent(headers, rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function generateSecureId(length = 20): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(length);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

export function sanitizeUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed.slice(0, 600);
  }
  return '';
}
