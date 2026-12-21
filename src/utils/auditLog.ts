import { AuditAction, AuditCategory, AuditFieldChange, AuditLogItem } from '../types/wedding';

export const AUDIT_CATEGORY_LABELS: Record<AuditCategory, string> = {
  budget: 'งบประมาณและชำระเงิน',
  'outbound-envelopes': 'ซองที่ต้องจ่าย',
  guests: 'แขกและสถานะตอบรับ',
  'guest-envelopes': 'เงินซองและของขวัญ',
  vendors: 'ผู้ให้บริการ',
  auspicious: 'ตารางฤกษ์',
  decisions: 'เรื่องที่ยังไม่ตัดสินใจ',
  members: 'สมาชิกและสิทธิ์',
  'gifts-cards': 'การ์ดและของชำร่วย',
  'emergency-kit': 'ชุดฉุกเฉินวันงาน',
  'venue-compare': 'เปรียบเทียบสถานที่',
  'backup-restore': 'สำรอง/กู้คืนข้อมูล',
};

export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  create: 'สร้าง',
  update: 'แก้ไข',
  delete: 'ลบ',
  revert: 'ย้อนกลับ',
};

export const AUDIT_FIELD_LABELS: Record<string, string> = {
  title: 'ชื่อรายการ',
  category: 'หมวด',
  estimatedAmount: 'งบประมาณ (บาท)',
  actualAmount: 'ราคาจริง (บาท)',
  paidAmount: 'จ่ายแล้ว (บาท)',
  payer: 'ผู้จ่าย',
  payerType: 'ฝ่ายผู้จ่าย',
  dueDate: 'กำหนดส่ง/จ่าย',
  vendorName: 'ร้านค้า',
  installments: 'งวดชำระ',
  recipient: 'ผู้รับซอง',
  quantity: 'จำนวนซอง',
  amountPerEnvelope: 'เงินต่อซอง (บาท)',
  preparer: 'ผู้เตรียม',
  holder: 'ผู้ถือวันงาน',
  ceremonyPhase: 'ช่วงพิธี',
  status: 'สถานะ',
  name: 'ชื่อ',
  nickname: 'ชื่อเล่น',
  familyName: 'ครอบครัว',
  group: 'กลุ่มแขก',
  side: 'ฝ่าย',
  phone: 'เบอร์โทร',
  companions: 'ผู้ติดตาม',
  childrenCount: 'เด็ก',
  invitationStatus: 'สถานะส่งการ์ด',
  rsvpStatus: 'สถานะตอบรับ',
  tableId: 'โต๊ะ',
  envelopeAmount: 'ยอดเงินซอง (บาท)',
  giftDescription: 'ของขวัญ',
  thankYouSent: 'ส่งคำขอบคุณแล้ว',
  quoteAmount: 'ราคาเสนอ (บาท)',
  depositAmount: 'มัดจำ (บาท)',
  bookingStatus: 'สถานะการจอง',
  ceremonyTitle: 'พิธี',
  date: 'วันที่',
  timeStart: 'เวลาเริ่ม',
  timeEnd: 'เวลาสิ้นสุด',
  kind: 'ประเภท',
  location: 'สถานที่',
  advisor: 'ผู้ดูฤกษ์',
  waitingOn: 'รอคำตอบจาก',
  owner: 'ผู้ติดตาม',
  priority: 'ความสำคัญ',
  resolutionSummary: 'ข้อสรุป',
  decidedDate: 'วันที่ตัดสินใจ',
  decidedBy: 'ผู้ตัดสินใจ',
  role: 'สิทธิ์',
  orderedQty: 'จำนวนที่สั่ง',
  unitPrice: 'ราคาต่อชิ้น',
  receivedQty: 'จำนวนที่รับแล้ว',
  distributedQty: 'จำนวนที่แจกแล้ว',
  prepared: 'เตรียมแล้ว',
  packageName: 'ชื่อแพ็กเกจ',
  basePrice: 'ราคาแพ็กเกจตั้งต้น (บาท)',
  priceIsPlusPlus: 'ราคาแบบ ++',
  includedGuests: 'จำนวนแขกในแพ็กเกจ',
  extraGuestPrice: 'ราคาแขกเพิ่ม (บาท/ท่าน)',
  timeSlotLabel: 'ช่วงเวลาจัดงาน',
  foodStyle: 'รูปแบบอาหาร',
  inclusions: 'รายการรวม/จ่ายเพิ่ม/หาเอง',
  extraFees: 'ค่านำเข้าและค่าใช้จ่ายเพิ่มเติม',
  notes: 'หมายเหตุ',
};

const IGNORED_AND_FORBIDDEN_FIELDS = new Set([
  'id',
  'createdAt',
  'updatedAt',
  'createdAtMs',
  'editToken',
  'lastEditProof',
  'token',
  'password',
  'secret',
  'apiKey',
  'idCard',
  'idCardNumber',
  'nationalId',
  'passportNumber',
  'passport',
  'documentFile',
  'fileData',
  'attachment',
]);

export function sanitizeAuditSnapshot(
  obj: Record<string, unknown> | null | undefined
): Record<string, unknown> | null {
  if (!obj) return null;
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (IGNORED_AND_FORBIDDEN_FIELDS.has(key) || val === undefined) continue;
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      if ('seconds' in val && 'nanoseconds' in val && Object.keys(val).length <= 2) continue;
    }
    out[key] = val;
  }
  return out;
}

export function formatAuditValue(val: unknown): string {
  if (val === null || val === undefined || val === '') return '—';
  if (typeof val === 'boolean') return val ? 'ใช่' : 'ไม่';
  if (typeof val === 'number') return String(val);
  if (typeof val === 'string') return val.slice(0, 160);
  if (Array.isArray(val)) {
    if (val.length === 0) return '0 รายการ';
    if (typeof val[0] === 'string' || typeof val[0] === 'number') {
      return val.join(', ').slice(0, 160);
    }
    return `${val.length} รายการ`;
  }
  try {
    return JSON.stringify(val).slice(0, 160);
  } catch {
    return '[ข้อมูล]';
  }
}

export function computeFieldChanges(
  before: Record<string, unknown> | null | undefined,
  after: Record<string, unknown> | null | undefined
): AuditFieldChange[] {
  const cleanBefore = sanitizeAuditSnapshot(before) || {};
  const cleanAfter = sanitizeAuditSnapshot(after) || {};
  const keys = Array.from(new Set([...Object.keys(cleanBefore), ...Object.keys(cleanAfter)]));
  const changes: AuditFieldChange[] = [];

  for (const key of keys) {
    if (IGNORED_AND_FORBIDDEN_FIELDS.has(key)) continue;
    const prevVal = cleanBefore[key];
    const nextVal = cleanAfter[key];
    const prevSerialized = JSON.stringify(prevVal ?? null);
    const nextSerialized = JSON.stringify(nextVal ?? null);
    if (prevSerialized === nextSerialized) continue;
    changes.push({
      field: key,
      label: AUDIT_FIELD_LABELS[key] || key,
      before: formatAuditValue(prevVal),
      after: formatAuditValue(nextVal),
    });
    if (changes.length >= 40) break;
  }

  return changes;
}

export interface AuditActor {
  uid: string;
  name: string;
  email: string;
}

export function buildAuditLogDraft(params: {
  actor: AuditActor;
  category: AuditCategory;
  collectionName: string;
  entityId: string;
  entityLabel: string;
  action: AuditAction;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  revertedFromLogId?: string;
  nowMs?: number;
}): Omit<AuditLogItem, 'id' | 'createdAt'> | null {
  const cleanBefore = sanitizeAuditSnapshot(params.before);
  const cleanAfter = sanitizeAuditSnapshot(params.after);
  const changes =
    params.action === 'update' || params.action === 'revert'
      ? computeFieldChanges(cleanBefore, cleanAfter)
      : params.action === 'create'
      ? computeFieldChanges(null, cleanAfter).slice(0, 10)
      : computeFieldChanges(cleanBefore, null).slice(0, 10);

  if (params.action === 'update' && changes.length === 0) {
    return null;
  }

  return {
    actorUid: params.actor.uid || 'local-owner',
    actorName: (params.actor.name || 'ผู้ใช้').slice(0, 120),
    actorEmail: (params.actor.email || '').slice(0, 200),
    category: params.category,
    collectionName: params.collectionName.slice(0, 64),
    entityId: params.entityId.slice(0, 128),
    entityLabel: (params.entityLabel || params.entityId).slice(0, 200),
    action: params.action,
    changes,
    beforeSnapshot: cleanBefore,
    afterSnapshot: cleanAfter,
    revertedFromLogId: (params.revertedFromLogId || '').slice(0, 128),
    createdAtMs: params.nowMs ?? Date.now(),
  };
}

const REVERTABLE_UPDATE_COLLECTIONS = new Set([
  'budgetItems',
  'outboundEnvelopes',
  'guests',
  'vendors',
  'venueComparisons',
]);

const REVERTABLE_DELETE_COLLECTIONS = new Set([
  'budgetItems',
  'outboundEnvelopes',
  'guests',
  'vendors',
  'venueComparisons',
  'auspiciousItems',
  'decisions',
  'emergencyKitItems',
  'giftTrackers',
]);

export function isAuditLogRevertable(entry: AuditLogItem): boolean {
  if (entry.action === 'update' && entry.beforeSnapshot) {
    return REVERTABLE_UPDATE_COLLECTIONS.has(entry.collectionName);
  }
  if (entry.action === 'delete' && entry.beforeSnapshot) {
    return REVERTABLE_DELETE_COLLECTIONS.has(entry.collectionName);
  }
  return false;
}

export interface RevertConflictField {
  field: string;
  label: string;
  expectedValue: string;
  currentValue: string;
  restoreValue: string;
}

export interface RevertConflictCheck {
  hasConflict: boolean;
  reason: string | null;
  conflictingFields: RevertConflictField[];
}

export function checkRevertConflict(
  entry: AuditLogItem,
  currentLiveDoc: Record<string, unknown> | null
): RevertConflictCheck {
  if (entry.action === 'delete') {
    if (currentLiveDoc) {
      return {
        hasConflict: true,
        reason: 'รายการนี้ถูกสร้างหรือกู้คืนกลับมาแล้วในระบบ หากยืนยันจะเขียนทับด้วยข้อมูลเดิมก่อนลบ',
        conflictingFields: [],
      };
    }
    return { hasConflict: false, reason: null, conflictingFields: [] };
  }

  if (entry.action === 'update') {
    if (!currentLiveDoc) {
      return {
        hasConflict: true,
        reason: 'รายการนี้ถูกลบไปแล้วหลังจากการแก้ไขนี้ หากยืนยันจะสร้างรายการกลับคืนด้วยค่าก่อนแก้',
        conflictingFields: [],
      };
    }

    const cleanCurrent = sanitizeAuditSnapshot(currentLiveDoc) || {};
    const expectedAfter = entry.afterSnapshot || {};
    const restoreBefore = entry.beforeSnapshot || {};
    const conflictingFields: RevertConflictField[] = [];

    const fieldsToCheck =
      entry.changes.length > 0
        ? entry.changes.map((c) => c.field)
        : Object.keys(expectedAfter);

    for (const field of fieldsToCheck) {
      const expectedSerialized = JSON.stringify(expectedAfter[field] ?? null);
      const currentSerialized = JSON.stringify(cleanCurrent[field] ?? null);
      if (expectedSerialized !== currentSerialized) {
        conflictingFields.push({
          field,
          label: AUDIT_FIELD_LABELS[field] || field,
          expectedValue: formatAuditValue(expectedAfter[field]),
          currentValue: formatAuditValue(cleanCurrent[field]),
          restoreValue: formatAuditValue(restoreBefore[field]),
        });
      }
    }

    if (conflictingFields.length > 0) {
      return {
        hasConflict: true,
        reason: 'ข้อมูลบางช่องถูกแก้ไขเพิ่มเติมไปแล้วหลังจากรายการประวัตินี้',
        conflictingFields,
      };
    }
  }

  return { hasConflict: false, reason: null, conflictingFields: [] };
}

export interface AuditFilterState {
  category: 'all' | AuditCategory;
  actorQuery: string;
  fromDate: string; // YYYY-MM-DD or ''
  toDate: string; // YYYY-MM-DD or ''
  search: string;
}

export function filterAuditLogs(
  logs: AuditLogItem[],
  filters: AuditFilterState
): AuditLogItem[] {
  const actorQ = filters.actorQuery.trim().toLowerCase();
  const searchQ = filters.search.trim().toLowerCase();
  const fromMs = filters.fromDate ? Date.parse(`${filters.fromDate}T00:00:00`) : null;
  const toMs = filters.toDate ? Date.parse(`${filters.toDate}T23:59:59.999`) : null;

  return [...logs]
    .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))
    .filter((log) => {
      if (filters.category !== 'all' && log.category !== filters.category) return false;
      if (actorQ) {
        const hay = `${log.actorName} ${log.actorEmail}`.toLowerCase();
        if (!hay.includes(actorQ)) return false;
      }
      if (fromMs !== null && !Number.isNaN(fromMs) && log.createdAtMs < fromMs) return false;
      if (toMs !== null && !Number.isNaN(toMs) && log.createdAtMs > toMs) return false;
      if (searchQ) {
        const changeText = log.changes
          .map((c) => `${c.label} ${c.before} ${c.after}`)
          .join(' ');
        const hay = `${log.entityLabel} ${AUDIT_CATEGORY_LABELS[log.category]} ${log.actorName} ${log.actorEmail} ${changeText}`.toLowerCase();
        if (!hay.includes(searchQ)) return false;
      }
      return true;
    });
}
