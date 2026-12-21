import {
  AuspiciousItem,
  BudgetItem,
  CeremonyItem,
  DayOpItem,
  DecisionItem,
  EmergencyKitItem,
  GiftTrackerItem,
  GuestItem,
  HelperItem,
  MorningPrepItem,
  OutboundEnvelopeItem,
  PhotoShotItem,
  PostDocItem,
  PostWeddingItem,
  PublicInvitationDoc,
  ScheduleItem,
  SeatingTable,
  ShuttleItem,
  TaskItem,
  TravelGroupItem,
  VendorItem,
  VenueComparisonItem,
  WeddingDoc,
} from '../types/wedding';
import { buildCsvContent } from './thaiFormat';

export const BACKUP_FORMAT = 'wanwiwah-wedding-backup' as const;
export const BACKUP_SCHEMA_VERSION = 1;

export interface BackupCollections {
  tasks: TaskItem[];
  ceremonies: CeremonyItem[];
  auspiciousItems: AuspiciousItem[];
  budgetItems: BudgetItem[];
  outboundEnvelopes: OutboundEnvelopeItem[];
  guests: GuestItem[];
  tables: SeatingTable[];
  vendors: VendorItem[];
  scheduleItems: ScheduleItem[];
  dayOps: DayOpItem[];
  postItems: PostWeddingItem[];
  helpers: HelperItem[];
  travelGroups: TravelGroupItem[];
  shuttles: ShuttleItem[];
  photoShots: PhotoShotItem[];
  morningPrepItems: MorningPrepItem[];
  postDocItems: PostDocItem[];
  decisions: DecisionItem[];
  emergencyKitItems: EmergencyKitItem[];
  giftTrackers: GiftTrackerItem[];
  venueComparisons: VenueComparisonItem[];
}

export type BackupCollectionKey = keyof BackupCollections;

export const BACKUP_COLLECTION_META: {
  key: BackupCollectionKey;
  label: string;
  csvFile: string;
}[] = [
  { key: 'tasks', label: 'เช็กลิสต์เตรียมงาน', csvFile: 'checklist.csv' },
  { key: 'ceremonies', label: 'พิธีการและสินสอด', csvFile: 'ceremonies.csv' },
  { key: 'auspiciousItems', label: 'ตารางฤกษ์', csvFile: 'auspicious.csv' },
  { key: 'decisions', label: 'เรื่องที่ยังไม่ตัดสินใจ', csvFile: 'decisions.csv' },
  { key: 'budgetItems', label: 'งบประมาณและการชำระเงิน', csvFile: 'budget.csv' },
  { key: 'outboundEnvelopes', label: 'ซองที่ต้องจ่าย', csvFile: 'outbound-envelopes.csv' },
  { key: 'guests', label: 'รายชื่อแขกและเงินซอง', csvFile: 'guests.csv' },
  { key: 'tables', label: 'ผังโต๊ะ', csvFile: 'tables.csv' },
  { key: 'giftTrackers', label: 'การ์ดและของชำร่วย', csvFile: 'cards-favors.csv' },
  { key: 'venueComparisons', label: 'เปรียบเทียบสถานที่จัดงาน', csvFile: 'venue-comparisons.csv' },
  { key: 'vendors', label: 'ผู้ให้บริการ', csvFile: 'vendors.csv' },
  { key: 'helpers', label: 'ทีมผู้ช่วยงาน', csvFile: 'helpers.csv' },
  { key: 'travelGroups', label: 'ที่พักและเดินทางญาติ', csvFile: 'travel-groups.csv' },
  { key: 'shuttles', label: 'รถรับส่งญาติ', csvFile: 'shuttles.csv' },
  { key: 'morningPrepItems', label: 'เตรียมตัวเช้าวันงาน', csvFile: 'morning-prep.csv' },
  { key: 'scheduleItems', label: 'คิววันงาน', csvFile: 'schedule.csv' },
  { key: 'dayOps', label: 'ทีม/เบอร์ฉุกเฉิน/แผนสำรอง', csvFile: 'day-ops.csv' },
  { key: 'emergencyKitItems', label: 'ชุดฉุกเฉินวันงาน', csvFile: 'emergency-kit.csv' },
  { key: 'photoShots', label: 'Shot list ช่างภาพ', csvFile: 'shot-list.csv' },
  { key: 'postItems', label: 'จดทะเบียนและหลังงาน', csvFile: 'post-wedding.csv' },
  { key: 'postDocItems', label: 'เอกสารหลังแต่ง', csvFile: 'post-docs.csv' },
];

export type BackupWeddingConfig = Omit<
  WeddingDoc,
  'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'lastBackupAt' | 'backupReminderDismissedAt'
>;

export interface WeddingBackupPayload {
  format: typeof BACKUP_FORMAT;
  schemaVersion: number;
  exportedAt: string;
  weddingTitle: string;
  missingCollections?: BackupCollectionKey[];
  counts: Record<BackupCollectionKey, number>;
  wedding: BackupWeddingConfig;
  publicInvitation: Omit<PublicInvitationDoc, 'weddingId' | 'updatedAt'> | null;
  collections: BackupCollections;
}

export interface BackupSourceState extends BackupCollections {
  wedding: WeddingDoc | null;
  invitation: PublicInvitationDoc | null;
}

const FORBIDDEN_BACKUP_KEYS = new Set([
  'ownerId',
  '__proto__',
  'constructor',
  'prototype',
  'createdAt',
  'updatedAt',
  'editToken',
  'lastEditProof',
  'inviteCode',
  'password',
  'token',
  'accessToken',
  'refreshToken',
  'apiKey',
  'secret',
  'members',
  'inviteCodes',
]);

function stripForbiddenKeys<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (FORBIDDEN_BACKUP_KEYS.has(k) || v === undefined) continue;
    if (Array.isArray(v)) {
      out[k] = v.map((item) =>
        item && typeof item === 'object' && !Array.isArray(item)
          ? stripForbiddenKeys(item as Record<string, unknown>)
          : item
      );
    } else if (v && typeof v === 'object') {
      // Skip Firestore Timestamp objects if nested
      if ('seconds' in v && 'nanoseconds' in v && Object.keys(v).length <= 2) continue;
      out[k] = stripForbiddenKeys(v as Record<string, unknown>);
    } else {
      out[k] = v;
    }
  }
  return out;
}

function sanitizeItems<T extends { id: string }>(items: T[]): T[] {
  return items.map((item) => stripForbiddenKeys(item as unknown as Record<string, unknown>) as T);
}

export function createBackupPayload(
  source: BackupSourceState,
  now: Date = new Date()
): WeddingBackupPayload {
  if (!source.wedding) {
    throw new Error('ไม่พบข้อมูลงานแต่งงานสำหรับสร้างไฟล์สำรอง');
  }

  const weddingConfig: BackupWeddingConfig = {
    coupleNames: source.wedding.coupleNames,
    ...(source.wedding.party1Name !== undefined ? { party1Name: source.wedding.party1Name } : {}),
    ...(source.wedding.party2Name !== undefined ? { party2Name: source.wedding.party2Name } : {}),
    ...(source.wedding.defaultSplitParty1Pct !== undefined
      ? { defaultSplitParty1Pct: source.wedding.defaultSplitParty1Pct }
      : {}),
    ...(source.wedding.categorySplitOverrides !== undefined
      ? { categorySplitOverrides: source.wedding.categorySplitOverrides }
      : {}),
    ...(source.wedding.cateringCalc !== undefined
      ? { cateringCalc: source.wedding.cateringCalc }
      : {}),
    weddingDate: source.wedding.weddingDate,
    weddingDateTBD: Boolean(source.wedding.weddingDateTBD),
    venueName: source.wedding.venueName,
    venueAddress: source.wedding.venueAddress,
    totalBudget: source.wedding.totalBudget,
    estimatedGuests: source.wedding.estimatedGuests,
    spouseNationality: source.wedding.spouseNationality,
    selectedCeremonies: source.wedding.selectedCeremonies || [],
    ...(source.wedding.photoCautionNotes !== undefined
      ? { photoCautionNotes: source.wedding.photoCautionNotes }
      : {}),
    ...(source.wedding.morningTargetTime !== undefined
      ? { morningTargetTime: source.wedding.morningTargetTime }
      : {}),
    ...(source.wedding.morningSourceAuspiciousId !== undefined
      ? { morningSourceAuspiciousId: source.wedding.morningSourceAuspiciousId }
      : {}),
    ...(source.wedding.morningVendorReadyTime !== undefined
      ? { morningVendorReadyTime: source.wedding.morningVendorReadyTime }
      : {}),
    ...(source.wedding.hiddenPostDocCategories !== undefined
      ? { hiddenPostDocCategories: source.wedding.hiddenPostDocCategories }
      : {}),
  };

  const collections: BackupCollections = {
    tasks: sanitizeItems(source.tasks || []),
    ceremonies: sanitizeItems(source.ceremonies || []),
    auspiciousItems: sanitizeItems(source.auspiciousItems || []),
    budgetItems: sanitizeItems(source.budgetItems || []),
    outboundEnvelopes: sanitizeItems(source.outboundEnvelopes || []),
    guests: sanitizeItems(source.guests || []),
    tables: sanitizeItems(source.tables || []),
    vendors: sanitizeItems(source.vendors || []),
    scheduleItems: sanitizeItems(source.scheduleItems || []),
    dayOps: sanitizeItems(source.dayOps || []),
    postItems: sanitizeItems(source.postItems || []),
    helpers: sanitizeItems(source.helpers || []),
    travelGroups: sanitizeItems(source.travelGroups || []),
    shuttles: sanitizeItems(source.shuttles || []),
    photoShots: sanitizeItems(source.photoShots || []),
    morningPrepItems: sanitizeItems(source.morningPrepItems || []),
    postDocItems: sanitizeItems(source.postDocItems || []),
    decisions: sanitizeItems(source.decisions || []),
    emergencyKitItems: sanitizeItems(source.emergencyKitItems || []),
    giftTrackers: sanitizeItems(source.giftTrackers || []),
    venueComparisons: sanitizeItems(source.venueComparisons || []),
  };

  const counts = {} as Record<BackupCollectionKey, number>;
  for (const meta of BACKUP_COLLECTION_META) {
    counts[meta.key] = collections[meta.key].length;
  }

  let publicInvitation: Omit<PublicInvitationDoc, 'weddingId' | 'updatedAt'> | null = null;
  if (source.invitation) {
    const { weddingId: _w, updatedAt: _u, ...rest } = source.invitation;
    publicInvitation = stripForbiddenKeys(rest as unknown as Record<string, unknown>) as Omit<
      PublicInvitationDoc,
      'weddingId' | 'updatedAt'
    >;
  }

  return {
    format: BACKUP_FORMAT,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    weddingTitle: source.wedding.coupleNames,
    counts,
    wedding: weddingConfig,
    publicInvitation,
    collections,
  };
}

export function buildBackupFilename(
  coupleNames: string,
  ext: 'json' | 'zip' = 'json',
  now: Date = new Date()
): string {
  const safeName = (coupleNames || 'wedding')
    .trim()
    .replace(/[\\/:*?"<>|\s]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48) || 'wedding';
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mi = String(now.getMinutes()).padStart(2, '0');
  return `backup-${safeName}-${yyyy}${mm}${dd}-${hh}${mi}.${ext}`;
}

export type BackupValidationResult =
  | { ok: true; payload: WeddingBackupPayload }
  | { ok: false; error: string };

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export function validateBackupPayload(rawText: string): BackupValidationResult {
  if (!rawText || !rawText.trim()) {
    return { ok: false, error: 'ไฟล์สำรองว่างเปล่า ไม่พบข้อมูล' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'ไฟล์ไม่ใช่รูปแบบ JSON ที่ถูกต้อง (อาจเสียหายหรือถูกแก้ไขผิดรูปแบบ)' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'โครงสร้างไฟล์สำรองไม่ถูกต้อง (ต้องเป็น JSON Object)' };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.format !== BACKUP_FORMAT) {
    return {
      ok: false,
      error: 'ไฟล์นี้ไม่ใช่ไฟล์สำรองของแอปวันวิวาห์ (format ไม่ตรงกัน)',
    };
  }

  if (typeof obj.schemaVersion !== 'number' || obj.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `เวอร์ชันรูปแบบไฟล์ไม่รองรับ (พบเวอร์ชัน ${String(obj.schemaVersion)} รองรับเวอร์ชัน ${BACKUP_SCHEMA_VERSION})`,
    };
  }

  if (!obj.wedding || typeof obj.wedding !== 'object' || Array.isArray(obj.wedding)) {
    return { ok: false, error: 'ไม่พบข้อมูลตั้งค่างาน (wedding) ในไฟล์สำรอง' };
  }

  const weddingObj = obj.wedding as Record<string, unknown>;
  if (typeof weddingObj.coupleNames !== 'string' || !weddingObj.coupleNames.trim()) {
    return { ok: false, error: 'ข้อมูลชื่องาน (coupleNames) ในไฟล์สำรองไม่ครบถ้วน' };
  }

  if (!obj.collections || typeof obj.collections !== 'object' || Array.isArray(obj.collections)) {
    return { ok: false, error: 'ไม่พบชุดข้อมูลหมวดหมู่ (collections) ในไฟล์สำรอง' };
  }

  const missingCollections: BackupCollectionKey[] = [];
  const rawCols = obj.collections as Record<string, unknown>;
  const collections = {} as BackupCollections;
  const counts = {} as Record<BackupCollectionKey, number>;

  for (const meta of BACKUP_COLLECTION_META) {
    const val = rawCols[meta.key];
    // Allow newer optional collections to be missing in older valid v1 files, defaulting to []
    if (val === undefined) {
      missingCollections.push(meta.key);
      collections[meta.key] = [] as never;
      counts[meta.key] = 0;
      continue;
    }
    if (!Array.isArray(val)) {
      return {
        ok: false,
        error: `หมวด "${meta.label}" (${meta.key}) ในไฟล์สำรองมีรูปแบบไม่ถูกต้อง (ต้องเป็นรายการ Array)`,
      };
    }
    const ids = new Set<string>();
    const cleanArr: Record<string, unknown>[] = [];
    for (let i = 0; i < val.length; i += 1) {
      const row = val[i];
      if (!row || typeof row !== 'object' || Array.isArray(row)) {
        return {
          ok: false,
          error: `พบข้อมูลเสียหายในหมวด "${meta.label}" ลำดับที่ ${i + 1}`,
        };
      }
      const rowObj = row as Record<string, unknown>;
      if (typeof rowObj.id !== 'string' || !SAFE_ID_REGEX.test(rowObj.id)) {
        return {
          ok: false,
          error: `พบรหัสรายการ (id) ไม่ถูกต้องในหมวด "${meta.label}" ลำดับที่ ${i + 1}`,
        };
      }
      if (ids.has(rowObj.id)) {
        return { ok: false, error: `พบรหัสรายการซ้ำในหมวด ${meta.label} ลำดับที่ ${i + 1}` };
      }
      ids.add(rowObj.id);
      cleanArr.push(stripForbiddenKeys(rowObj));
    }
    const recorded = (obj.counts as Record<string, unknown> | undefined)?.[meta.key];
    if (recorded !== undefined && recorded !== cleanArr.length) {
      return { ok: false, error: `จำนวนรายการในหมวด ${meta.label} ไม่ตรงกับไฟล์สำรอง` };
    }
    collections[meta.key] = cleanArr as never;
    counts[meta.key] = cleanArr.length;
  }

  if (missingCollections.length === BACKUP_COLLECTION_META.length) {
    return { ok: false, error: 'ไฟล์ไม่มีหมวดข้อมูลที่รองรับ' };
  }
  const sanitizedWedding = stripForbiddenKeys(weddingObj) as unknown as BackupWeddingConfig;
  const publicInvitation =
    obj.publicInvitation && typeof obj.publicInvitation === 'object' && !Array.isArray(obj.publicInvitation)
      ? (stripForbiddenKeys(obj.publicInvitation as Record<string, unknown>) as Omit<
          PublicInvitationDoc,
          'weddingId' | 'updatedAt'
        >)
      : null;

  return {
    ok: true,
    payload: {
      format: BACKUP_FORMAT,
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      weddingTitle:
        typeof obj.weddingTitle === 'string' && obj.weddingTitle.trim()
          ? obj.weddingTitle
          : sanitizedWedding.coupleNames,
      counts,
      missingCollections,
      wedding: sanitizedWedding,
      publicInvitation,
      collections,
    },
  };
}

export interface BackupDiffRow {
  key: BackupCollectionKey;
  label: string;
  fileCount: number;
  currentCount: number;
}

export function computeBackupDiffSummary(
  current: BackupSourceState,
  payload: WeddingBackupPayload
): BackupDiffRow[] {
  return BACKUP_COLLECTION_META.map((meta) => ({
    key: meta.key,
    label: meta.label,
    fileCount: (payload.collections[meta.key] || []).length,
    currentCount: (current[meta.key] || []).length,
  }));
}

export type RestoreMode = 'merge' | 'replace';

export function assertSafeRestore(payload: WeddingBackupPayload, mode: RestoreMode) {
  if (mode === 'replace' && (payload.missingCollections?.length ||
    BACKUP_COLLECTION_META.some(({ key }) => !Array.isArray(payload.collections[key])))) {
    throw new Error('ไฟล์ขาดบางหมวด ใช้ได้เฉพาะโหมดรวมข้อมูลเพื่อป้องกันการลบโดยไม่ตั้งใจ');
  }
}

export function countRestoreDeletes(current: BackupSourceState, payload: WeddingBackupPayload) {
  return BACKUP_COLLECTION_META.reduce((count, { key }) => {
    const keep = new Set(payload.collections[key].map(row => row.id));
    return count + current[key].filter(row => !keep.has(row.id)).length;
  }, 0);
}

export function applyBackupToLocalState<T extends BackupSourceState>(
  current: T,
  payload: WeddingBackupPayload,
  mode: RestoreMode
): { nextState: T; restoredCount: number } {
  assertSafeRestore(payload, mode);
  let restoredCount = 0;
  const nextCollections = {} as BackupCollections;

  for (const meta of BACKUP_COLLECTION_META) {
    const incomingList = payload.collections[meta.key] || [];
    restoredCount += incomingList.length;

    if (mode === 'replace') {
      nextCollections[meta.key] = [...incomingList] as never;
    } else {
      const existingList = (current[meta.key] || []) as { id: string }[];
      const map = new Map<string, unknown>();
      for (const item of existingList) {
        map.set(item.id, item);
      }
      for (const item of incomingList as { id: string }[]) {
        map.set(item.id, item);
      }
      nextCollections[meta.key] = Array.from(map.values()) as never;
    }
  }

  const nextWedding: WeddingDoc | null = current.wedding
    ? {
        ...current.wedding,
        ...payload.wedding,
        id: current.wedding.id,
        ownerId: current.wedding.ownerId,
      }
    : null;

  const nextInvitation: PublicInvitationDoc | null =
    payload.publicInvitation && current.wedding
      ? {
          weddingId: current.wedding.id,
          ...payload.publicInvitation,
        }
      : current.invitation;

  return {
    nextState: {
      ...current,
      wedding: nextWedding,
      invitation: nextInvitation,
      ...nextCollections,
    },
    restoredCount,
  };
}

export function isBackupOverdue(
  lastBackupAt?: string,
  dismissedAt?: string,
  now: Date = new Date()
): { overdue: boolean; daysSinceBackup: number | null } {
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const nowMs = now.getTime();

  // If dismissed within the last 7 days, suppress reminder
  if (dismissedAt) {
    const dismissedMs = Date.parse(dismissedAt);
    if (!Number.isNaN(dismissedMs) && nowMs - dismissedMs < sevenDaysMs) {
      const daysSince = lastBackupAt && !Number.isNaN(Date.parse(lastBackupAt))
        ? Math.floor((nowMs - Date.parse(lastBackupAt)) / (24 * 60 * 60 * 1000))
        : null;
      return { overdue: false, daysSinceBackup: daysSince };
    }
  }

  if (!lastBackupAt) {
    return { overdue: true, daysSinceBackup: null };
  }

  const lastMs = Date.parse(lastBackupAt);
  if (Number.isNaN(lastMs)) {
    return { overdue: true, daysSinceBackup: null };
  }

  const diffMs = nowMs - lastMs;
  const days = Math.floor(diffMs / (24 * 60 * 60 * 1000));
  return { overdue: diffMs >= sevenDaysMs, daysSinceBackup: Math.max(0, days) };
}

export function buildCategoryCsvMap(source: BackupSourceState): {
  key: BackupCollectionKey;
  label: string;
  filename: string;
  rowCount: number;
  csv: string;
}[] {
  return [
    {
      key: 'tasks',
      label: 'เช็กลิสต์เตรียมงาน',
      filename: 'checklist.csv',
      rowCount: source.tasks.length,
      csv: buildCsvContent(
        ['ชื่องาน', 'ช่วงเวลา', 'กำหนดส่ง', 'ผู้รับผิดชอบ', 'สถานะ', 'ความสำคัญ', 'หมายเหตุ'],
        source.tasks.map((t) => [t.title, t.phase, t.dueDate, t.assignee, t.status, t.priority, t.notes])
      ),
    },
    {
      key: 'ceremonies',
      label: 'พิธีการและสินสอด',
      filename: 'ceremonies.csv',
      rowCount: source.ceremonies.length,
      csv: buildCsvContent(
        ['ชื่อพิธี', 'เปิดใช้งาน', 'เวลาเริ่ม', 'เวลาสิ้นสุด', 'สถานที่', 'ซองกั้นประตู', 'หมายเหตุ'],
        source.ceremonies.map((c) => [
          c.title,
          c.enabled ? 'ใช่' : 'ไม่',
          c.timeStart,
          c.timeEnd,
          c.location,
          c.gateEnvelopeCount,
          c.notes,
        ])
      ),
    },
    {
      key: 'auspiciousItems',
      label: 'ตารางฤกษ์',
      filename: 'auspicious.csv',
      rowCount: source.auspiciousItems.length,
      csv: buildCsvContent(
        ['พิธี', 'วันที่', 'เวลาเริ่ม', 'เวลาสิ้นสุด', 'ประเภท', 'สถานที่', 'ผู้ดูฤกษ์', 'หมายเหตุ'],
        source.auspiciousItems.map((a) => [
          a.ceremonyTitle,
          a.date,
          a.timeStart,
          a.timeEnd,
          a.kind === 'auspicious' ? 'ฤกษ์ดี' : 'ฤกษ์สะดวก',
          a.location,
          a.advisor,
          a.notes,
        ])
      ),
    },
    {
      key: 'decisions',
      label: 'เรื่องที่ยังไม่ตัดสินใจ',
      filename: 'decisions.csv',
      rowCount: source.decisions.length,
      csv: buildCsvContent(
        ['หัวข้อ', 'หมวด', 'รอใคร', 'ผู้ติดตาม', 'กำหนดตัดสินใจ', 'สถานะ', 'ข้อสรุป', 'หมายเหตุ'],
        source.decisions.map((d) => [
          d.title,
          d.category,
          d.waitingOn,
          d.owner,
          d.dueDate,
          d.status,
          d.resolutionSummary,
          d.description,
        ])
      ),
    },
    {
      key: 'budgetItems',
      label: 'งบประมาณและการชำระเงิน',
      filename: 'budget.csv',
      rowCount: source.budgetItems.length,
      csv: buildCsvContent(
        ['หมวด', 'รายการ', 'งบประมาณ', 'ราคาจริง', 'จ่ายแล้ว', 'ผู้จ่าย', 'กำหนดจ่าย', 'ร้านค้า', 'หมายเหตุ'],
        source.budgetItems.map((b) => [
          b.category,
          b.title,
          b.estimatedAmount,
          b.actualAmount,
          b.paidAmount,
          b.payer,
          b.dueDate,
          b.vendorName,
          b.notes,
        ])
      ),
    },
    {
      key: 'outboundEnvelopes',
      label: 'ซองที่ต้องจ่าย',
      filename: 'outbound-envelopes.csv',
      rowCount: source.outboundEnvelopes.length,
      csv: buildCsvContent(
        ['ผู้รับ', 'หมวด', 'จำนวนซอง', 'ต่อซอง', 'รวม', 'ผู้เตรียม', 'ผู้ถือวันงาน', 'ช่วงพิธี', 'สถานะ', 'หมายเหตุ'],
        source.outboundEnvelopes.map((e) => [
          e.recipient,
          e.category,
          e.quantity,
          e.amountPerEnvelope,
          e.quantity * e.amountPerEnvelope,
          e.preparer,
          e.holder,
          e.ceremonyPhase,
          e.status,
          e.notes,
        ])
      ),
    },
    {
      key: 'guests',
      label: 'รายชื่อแขกและเงินซอง',
      filename: 'guests.csv',
      rowCount: source.guests.length,
      csv: buildCsvContent(
        [
          'ชื่อ',
          'ชื่อเล่น',
          'ครอบครัว',
          'กลุ่ม',
          'ฝ่าย',
          'เบอร์โทร',
          'ผู้ติดตาม',
          'เด็ก',
          'ส่งการ์ด',
          'ตอบรับ',
          'เงินซอง',
          'ของขวัญ',
          'หมายเหตุ',
        ],
        source.guests.map((g) => [
          g.name,
          g.nickname,
          g.familyName,
          g.group,
          g.side,
          g.phone,
          g.companions,
          g.childrenCount,
          g.invitationStatus,
          g.rsvpStatus,
          g.envelopeAmount,
          g.giftDescription,
          g.notes,
        ])
      ),
    },
    {
      key: 'tables',
      label: 'ผังโต๊ะ',
      filename: 'tables.csv',
      rowCount: source.tables.length,
      csv: buildCsvContent(
        ['ชื่อโต๊ะ', 'จำนวนที่นั่ง', 'โซน'],
        source.tables.map((t) => [t.name, t.capacity, t.zone])
      ),
    },
    {
      key: 'giftTrackers',
      label: 'การ์ดและของชำร่วย',
      filename: 'cards-favors.csv',
      rowCount: source.giftTrackers.length,
      csv: buildCsvContent(
        ['ประเภท', 'ชื่อรายการ', 'ร้าน', 'วันที่สั่ง', 'กำหนดรับ', 'สั่งซื้อ', 'ราคาต่อชิ้น', 'รับแล้ว', 'แจกแล้ว', 'คงเหลือ', 'หมายเหตุ'],
        source.giftTrackers.map((g) => [
          g.kind,
          g.name,
          g.vendorName,
          g.orderDate,
          g.expectedReceiveDate,
          g.orderedQty,
          g.unitPrice,
          g.receivedQty,
          g.distributedQty,
          Math.max(0, g.receivedQty - g.distributedQty),
          g.notes,
        ])
      ),
    },
    {
      key: 'venueComparisons',
      label: 'เปรียบเทียบสถานที่จัดงาน',
      filename: 'venue-comparisons.csv',
      rowCount: (source.venueComparisons || []).length,
      csv: buildCsvContent(
        [
          'สถานที่',
          'แพ็กเกจ',
          'ทำเล',
          'สถานะ',
          'ราคาตั้งต้น',
          'Net/++',
          'รองรับแขก(ในแพ็ก)',
          'เพิ่มแขก(บาท/ท่าน)',
          'ช่วงเวลาจัดงาน',
          'รูปแบบอาหาร',
          'มัดจำ',
          'หมายเหตุ',
        ],
        (source.venueComparisons || []).map((v) => [
          v.name,
          v.packageName,
          v.location,
          v.status,
          v.basePrice,
          v.priceIsPlusPlus ? `++ (${v.serviceChargePct}%+${v.vatPct}%)` : 'Net',
          v.includedGuests,
          v.extraGuestPrice,
          v.timeSlotLabel,
          v.foodStyle,
          v.depositAmount,
          v.notes,
        ])
      ),
    },
    {
      key: 'vendors',
      label: 'ผู้ให้บริการ',
      filename: 'vendors.csv',
      rowCount: source.vendors.length,
      csv: buildCsvContent(
        ['หมวด', 'ชื่อร้าน', 'ผู้ติดต่อ', 'เบอร์โทร', 'LINE', 'ราคาเสนอ', 'มัดจำ', 'สถานะ', 'หมายเหตุ'],
        source.vendors.map((v) => [
          v.category,
          v.name,
          v.contactName,
          v.phone,
          v.lineId,
          v.quoteAmount,
          v.depositAmount,
          v.bookingStatus,
          v.notes,
        ])
      ),
    },
    {
      key: 'helpers',
      label: 'ทีมผู้ช่วยงาน',
      filename: 'helpers.csv',
      rowCount: source.helpers.length,
      csv: buildCsvContent(
        ['ชื่อ', 'ฝ่าย', 'บทบาท', 'เบอร์โทร', 'หน้าที่', 'เวลานัด', 'จุดนัดพบ', 'ชุด', 'สถานะ', 'หมายเหตุ'],
        source.helpers.map((h) => [
          h.name,
          h.side,
          h.role,
          h.phone,
          h.duties,
          h.meetingTime,
          h.meetingPoint,
          h.dressCode,
          h.status,
          h.notes,
        ])
      ),
    },
    {
      key: 'travelGroups',
      label: 'ที่พักและเดินทางญาติ',
      filename: 'travel-groups.csv',
      rowCount: source.travelGroups.length,
      csv: buildCsvContent(
        ['กลุ่มญาติ', 'ผู้ใหญ่', 'เด็ก', 'โรงแรม', 'ห้อง', 'เช็กอิน', 'เช็กเอาต์', 'ค่าที่พัก', 'ผู้ดูแล', 'หมายเหตุ'],
        source.travelGroups.map((tg) => [
          tg.groupName,
          tg.adultsCount,
          tg.childrenCount,
          tg.hotelName,
          tg.roomDetail,
          tg.checkInDate,
          tg.checkOutDate,
          tg.lodgingCost,
          tg.caretakerName,
          tg.notes,
        ])
      ),
    },
    {
      key: 'shuttles',
      label: 'รถรับส่งญาติ',
      filename: 'shuttles.csv',
      rowCount: source.shuttles.length,
      csv: buildCsvContent(
        ['วันที่', 'เวลา', 'จุดรับ', 'จุดส่ง', 'ที่นั่ง', 'คนขับ/บริษัท', 'เบอร์โทร', 'ค่าใช้จ่าย', 'หมายเหตุ'],
        source.shuttles.map((s) => [
          s.date,
          s.time,
          s.origin,
          s.destination,
          s.seatCapacity,
          s.driverOrCompany,
          s.driverPhone,
          s.cost,
          s.notes,
        ])
      ),
    },
    {
      key: 'morningPrepItems',
      label: 'เตรียมตัวเช้าวันงาน',
      filename: 'morning-prep.csv',
      rowCount: source.morningPrepItems.length,
      csv: buildCsvContent(
        ['ประเภท', 'ฝ่าย', 'กิจกรรม', 'ระยะเวลา(นาที)', 'เผื่อเวลา(นาที)', 'ผู้ดูแล', 'สถานที่', 'เตรียมแล้ว'],
        source.morningPrepItems.map((m) => [
          m.kind,
          m.party,
          m.title,
          m.durationMinutes,
          m.bufferMinutes,
          m.owner,
          m.location,
          m.checked ? 'ใช่' : 'ยัง',
        ])
      ),
    },
    {
      key: 'scheduleItems',
      label: 'คิววันงาน',
      filename: 'schedule.csv',
      rowCount: source.scheduleItems.length,
      csv: buildCsvContent(
        ['เวลาเริ่ม', 'เวลาสิ้นสุด', 'กิจกรรม', 'สถานที่', 'ผู้รับผิดชอบ', 'หมายเหตุ'],
        source.scheduleItems.map((s) => [s.timeStart, s.timeEnd, s.title, s.location, s.owner, s.notes])
      ),
    },
    {
      key: 'dayOps',
      label: 'ทีม/เบอร์ฉุกเฉิน/แผนสำรอง',
      filename: 'day-ops.csv',
      rowCount: source.dayOps.length,
      csv: buildCsvContent(
        ['ประเภท', 'หัวข้อ', 'รายละเอียด', 'เบอร์โทร', 'เช็กแล้ว'],
        source.dayOps.map((d) => [d.kind, d.title, d.detail, d.phone, d.checked ? 'ใช่' : 'ยัง'])
      ),
    },
    {
      key: 'emergencyKitItems',
      label: 'ชุดฉุกเฉินวันงาน',
      filename: 'emergency-kit.csv',
      rowCount: source.emergencyKitItems.length,
      csv: buildCsvContent(
        ['หมวด', 'รายการ', 'เตรียมแล้ว', 'ผู้ถือ', 'หมายเหตุ'],
        source.emergencyKitItems.map((k) => [
          k.category,
          k.name,
          k.prepared ? 'เตรียมแล้ว' : 'ยังไม่เตรียม',
          k.holder,
          k.notes,
        ])
      ),
    },
    {
      key: 'photoShots',
      label: 'Shot list ช่างภาพ',
      filename: 'shot-list.csv',
      rowCount: source.photoShots.length,
      csv: buildCsvContent(
        ['ช่วง', 'หัวข้อ', 'บุคคล', 'สถานที่', 'ความสำคัญ', 'ผู้เรียกคิว', 'สถานะ', 'หมายเหตุ'],
        source.photoShots.map((p) => [
          p.phase,
          p.title,
          (p.people || []).join(', '),
          p.location,
          p.priority,
          p.callerName,
          p.status,
          p.photographerNotes,
        ])
      ),
    },
    {
      key: 'postItems',
      label: 'จดทะเบียนและหลังงาน',
      filename: 'post-wedding.csv',
      rowCount: source.postItems.length,
      csv: buildCsvContent(
        ['ประเภท', 'รายการ', 'กำหนดส่ง', 'ผู้รับผิดชอบ', 'เสร็จแล้ว', 'หมายเหตุ'],
        source.postItems.map((p) => [p.kind, p.title, p.dueDate, p.assignee, p.done ? 'ใช่' : 'ยัง', p.notes])
      ),
    },
    {
      key: 'postDocItems',
      label: 'เอกสารหลังแต่ง',
      filename: 'post-docs.csv',
      rowCount: source.postDocItems.length,
      csv: buildCsvContent(
        ['หมวด', 'รายการ', 'ฝ่าย', 'หน่วยงาน', 'กำหนด', 'สถานะ', 'หมายเหตุ'],
        source.postDocItems.map((p) => [
          p.category,
          p.title,
          p.ownerParty,
          p.agency,
          p.dueDate,
          p.status,
          p.notes,
        ])
      ),
    },
  ];
}
