import {
  BudgetItem,
  CeremonyItem,
  GuestItem,
  HelperItem,
  MorningPrepItem,
  MorningPrepParty,
  PHOTO_SHOT_PHASES,
  PhotoShotItem,
  PhotoShotPhase,
  POST_DOC_CATEGORIES,
  PostDocCategory,
  PostDocItem,
  ShuttleItem,
  TravelGroupItem,
  WeddingDoc,
} from '../types/wedding';
import { timeToMinutes } from './planningLogic';
import { formatThaiDate } from './thaiFormat';

// ============================================================================
// Feature #5: ทีมผู้ช่วยงาน (Wedding Helpers Roster)
// ============================================================================

export interface HelperConflictWarning {
  helperName: string;
  helperIds: string[];
  reason: string;
}

function intervalsOverlap(
  aStart: number,
  aEnd: number | null,
  bStart: number,
  bEnd: number | null
): boolean {
  const effectiveAEnd = aEnd !== null && aEnd > aStart ? aEnd : aStart + 1;
  const effectiveBEnd = bEnd !== null && bEnd > bStart ? bEnd : bStart + 1;
  return aStart < effectiveBEnd && bStart < effectiveAEnd;
}

export function detectHelperTimeConflicts(
  helpers: HelperItem[],
  ceremonies: CeremonyItem[]
): HelperConflictWarning[] {
  const warnings: HelperConflictWarning[] = [];
  const ceremonyMap = new Map(ceremonies.map((c) => [c.id, c]));
  const activeHelpers = helpers.filter((h) => h.status !== 'declined');

  // 1. Check within each helper record: assigned ceremonies with overlapping times
  for (const h of activeHelpers) {
    const linkedCeremonies = (h.ceremonyIds || [])
      .map((id) => ceremonyMap.get(id))
      .filter((c): c is CeremonyItem => Boolean(c && c.timeStart));

    for (let i = 0; i < linkedCeremonies.length; i += 1) {
      for (let j = i + 1; j < linkedCeremonies.length; j += 1) {
        const c1 = linkedCeremonies[i];
        const c2 = linkedCeremonies[j];
        const s1 = timeToMinutes(c1.timeStart);
        const e1 = c1.timeEnd ? timeToMinutes(c1.timeEnd) : null;
        const s2 = timeToMinutes(c2.timeStart);
        const e2 = c2.timeEnd ? timeToMinutes(c2.timeEnd) : null;
        if (s1 !== null && s2 !== null && intervalsOverlap(s1, e1, s2, e2)) {
          warnings.push({
            helperName: h.name,
            helperIds: [h.id],
            reason: `คุณ ${h.name} ถูกผูกกับพิธี “${c1.title}” (${c1.timeStart}${c1.timeEnd ? `–${c1.timeEnd}` : ''}) และ “${c2.title}” (${c2.timeStart}${c2.timeEnd ? `–${c2.timeEnd}` : ''}) ซึ่งเวลาซ้อนทับกัน`,
          });
        }
      }
    }
  }

  // 2. Check across multiple records belonging to the same person (same normalized name)
  const byName = new Map<string, HelperItem[]>();
  for (const h of activeHelpers) {
    const key = h.name.trim().toLowerCase();
    if (!key) continue;
    const list = byName.get(key) ?? [];
    list.push(h);
    byName.set(key, list);
  }

  for (const group of byName.values()) {
    if (group.length < 2) continue;
    for (let i = 0; i < group.length; i += 1) {
      for (let j = i + 1; j < group.length; j += 1) {
        const a = group[i];
        const b = group[j];
        const aStart = timeToMinutes(a.meetingTime);
        const aEnd = a.meetingEndTime ? timeToMinutes(a.meetingEndTime) : null;
        const bStart = timeToMinutes(b.meetingTime);
        const bEnd = b.meetingEndTime ? timeToMinutes(b.meetingEndTime) : null;
        if (aStart !== null && bStart !== null && intervalsOverlap(aStart, aEnd, bStart, bEnd)) {
          warnings.push({
            helperName: a.name,
            helperIds: [a.id, b.id],
            reason: `คุณ ${a.name} มีเวลานัดหมายซ้อนทับกันระหว่างหน้าที่ “${a.role}” (${a.meetingTime}${a.meetingEndTime ? `–${a.meetingEndTime}` : ''}) และ “${b.role}” (${b.meetingTime}${b.meetingEndTime ? `–${b.meetingEndTime}` : ''})`,
          });
        }
      }
    }
  }

  return warnings;
}

export interface HelperSummary {
  total: number;
  accepted: number;
  invited: number;
  declined: number;
  byRole: { role: string; total: number; accepted: number }[];
  byCeremony: {
    ceremonyId: string;
    ceremonyTitle: string;
    helpers: HelperItem[];
  }[];
}

export function summarizeHelpers(
  helpers: HelperItem[],
  ceremonies: CeremonyItem[]
): HelperSummary {
  let accepted = 0;
  let invited = 0;
  let declined = 0;
  const roleMap = new Map<string, { total: number; accepted: number }>();

  for (const h of helpers) {
    if (h.status === 'accepted') accepted += 1;
    else if (h.status === 'declined') declined += 1;
    else invited += 1;

    const rKey = h.role.trim() || 'บทบาทอื่น ๆ';
    const cur = roleMap.get(rKey) ?? { total: 0, accepted: 0 };
    cur.total += 1;
    if (h.status === 'accepted') cur.accepted += 1;
    roleMap.set(rKey, cur);
  }

  const enabledCeremonies = [...ceremonies]
    .filter((c) => c.enabled !== false)
    .sort((a, b) => a.order - b.order);

  const byCeremony = enabledCeremonies.map((c) => ({
    ceremonyId: c.id,
    ceremonyTitle: c.title,
    helpers: helpers.filter((h) => (h.ceremonyIds || []).includes(c.id)),
  }));

  return {
    total: helpers.length,
    accepted,
    invited,
    declined,
    byRole: Array.from(roleMap.entries()).map(([role, stats]) => ({ role, ...stats })),
    byCeremony,
  };
}

/**
 * Generates a LINE appointment message strictly from the fields actually entered by the user.
 * Never fabricates copy or appends unentered details.
 */
export function buildHelperLineMessage(
  helper: HelperItem,
  wedding: Pick<WeddingDoc, 'coupleNames' | 'weddingDate' | 'weddingDateTBD' | 'venueName'>,
  ceremonyTitles: string[]
): string {
  const lines: string[] = [];
  if (wedding.coupleNames.trim()) {
    lines.push(`งานแต่งงาน: ${wedding.coupleNames.trim()}`);
  }
  if (!wedding.weddingDateTBD && wedding.weddingDate.trim()) {
    lines.push(`วันที่: ${formatThaiDate(wedding.weddingDate, true)}`);
  }
  if (wedding.venueName.trim()) {
    lines.push(`สถานที่: ${wedding.venueName.trim()}`);
  }
  if (helper.name.trim()) {
    lines.push(`ผู้ช่วยงาน: ${helper.name.trim()}`);
  }
  if (helper.role.trim()) {
    lines.push(`บทบาท: ${helper.role.trim()}`);
  }
  if (helper.side.trim()) {
    lines.push(`ฝ่าย: ${helper.side.trim()}`);
  }
  if (helper.meetingTime.trim()) {
    const timeRange = helper.meetingEndTime.trim()
      ? `${helper.meetingTime.trim()}–${helper.meetingEndTime.trim()} น.`
      : `${helper.meetingTime.trim()} น.`;
    lines.push(`เวลานัดหมาย: ${timeRange}`);
  }
  if (helper.meetingPoint.trim()) {
    lines.push(`จุดนัดพบ: ${helper.meetingPoint.trim()}`);
  }
  if (helper.duties.trim()) {
    lines.push(`หน้าที่: ${helper.duties.trim()}`);
  }
  if (ceremonyTitles.length > 0) {
    lines.push(`พิธีที่รับผิดชอบ: ${ceremonyTitles.join(', ')}`);
  }
  if (helper.dressCode.trim()) {
    lines.push(`ชุดที่ต้องใส่: ${helper.dressCode.trim()}`);
  }
  if (helper.notes.trim()) {
    lines.push(`หมายเหตุ: ${helper.notes.trim()}`);
  }
  return lines.join('\n');
}

// ============================================================================
// Feature #6: ที่พักและการเดินทางของญาติต่างจังหวัด
// ============================================================================

export function getTravelGroupHeadcount(
  group: Pick<TravelGroupItem, 'adultsCount' | 'childrenCount'>
): number {
  return Math.max(0, Math.floor(Number(group.adultsCount) || 0)) +
    Math.max(0, Math.floor(Number(group.childrenCount) || 0));
}

export interface ShuttleOccupancyResult {
  assignedGroups: TravelGroupItem[];
  assignedPeople: number;
  seatCapacity: number;
  isOverCapacity: boolean;
  overflowCount: number;
}

export function computeShuttleOccupancy(
  shuttle: ShuttleItem,
  groups: TravelGroupItem[]
): ShuttleOccupancyResult {
  const groupMap = new Map(groups.map((g) => [g.id, g]));
  const assignedGroups = (shuttle.assignedGroupIds || [])
    .map((id) => groupMap.get(id))
    .filter((g): g is TravelGroupItem => Boolean(g));
  const assignedPeople = assignedGroups.reduce((sum, g) => sum + getTravelGroupHeadcount(g), 0);
  const seatCapacity = Math.max(1, Math.floor(Number(shuttle.seatCapacity) || 1));
  const overflowCount = Math.max(0, assignedPeople - seatCapacity);
  return {
    assignedGroups,
    assignedPeople,
    seatCapacity,
    isOverCapacity: assignedPeople > seatCapacity,
    overflowCount,
  };
}

function expandStayDates(checkInDate: string, checkOutDate: string): string[] {
  if (!checkInDate) return [];
  const start = new Date(`${checkInDate}T00:00:00`);
  if (Number.isNaN(start.getTime())) return [];
  if (!checkOutDate) return [checkInDate];
  const end = new Date(`${checkOutDate}T00:00:00`);
  if (Number.isNaN(end.getTime()) || end <= start) return [checkInDate];

  const dates: string[] = [];
  const cur = new Date(start);
  let guard = 0;
  while (cur < end && guard < 31) {
    const y = cur.getFullYear();
    const m = String(cur.getMonth() + 1).padStart(2, '0');
    const d = String(cur.getDate()).padStart(2, '0');
    dates.push(`${y}-${m}-${d}`);
    cur.setDate(cur.getDate() + 1);
    guard += 1;
  }
  return dates;
}

export interface DailyTravelSummary {
  date: string;
  stayingPeople: number;
  stayingGroupsCount: number;
  roomEntries: { groupName: string; hotelName: string; roomDetail: string; headcount: number }[];
  arrivals: {
    groupId: string;
    groupName: string;
    headcount: number;
    arrivalTime: string;
    arrivalLocation: string;
    travelMethod: string;
    needsShuttle: boolean;
  }[];
}

export function summarizeTravelByDate(groups: TravelGroupItem[]): DailyTravelSummary[] {
  const dateMap = new Map<string, DailyTravelSummary>();

  const ensureDay = (date: string): DailyTravelSummary => {
    let day = dateMap.get(date);
    if (!day) {
      day = { date, stayingPeople: 0, stayingGroupsCount: 0, roomEntries: [], arrivals: [] };
      dateMap.set(date, day);
    }
    return day;
  };

  for (const g of groups) {
    const headcount = getTravelGroupHeadcount(g);
    if (g.needsLodging && g.checkInDate) {
      for (const stayDate of expandStayDates(g.checkInDate, g.checkOutDate)) {
        const day = ensureDay(stayDate);
        day.stayingPeople += headcount;
        day.stayingGroupsCount += 1;
        day.roomEntries.push({
          groupName: g.groupName,
          hotelName: g.hotelName || 'ยังไม่ระบุโรงแรม',
          roomDetail: g.roomDetail || 'ยังไม่ระบุห้อง',
          headcount,
        });
      }
    }

    if (g.arrivalDate) {
      const day = ensureDay(g.arrivalDate);
      day.arrivals.push({
        groupId: g.id,
        groupName: g.groupName,
        headcount,
        arrivalTime: g.arrivalTime || '',
        arrivalLocation: g.arrivalLocation || '',
        travelMethod: g.travelMethod || '',
        needsShuttle: g.needsShuttle,
      });
    }
  }

  return Array.from(dateMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((day) => ({
      ...day,
      arrivals: [...day.arrivals].sort((a, b) =>
        (a.arrivalTime || '99:99').localeCompare(b.arrivalTime || '99:99')
      ),
    }));
}

export interface TravelBudgetCandidate {
  sourceType: 'lodging' | 'shuttle';
  sourceId: string;
  category: 'ที่พัก' | 'เดินทาง';
  title: string;
  amount: number;
  notes: string;
  alreadySynced: boolean;
}

export function computeCoupleTravelBudgetCandidates(
  groups: TravelGroupItem[],
  shuttles: ShuttleItem[],
  existingBudgetItems: BudgetItem[]
): TravelBudgetCandidate[] {
  const existingIds = new Set(existingBudgetItems.map((b) => b.id));
  const existingNotes = existingBudgetItems.map((b) => b.notes || '');
  const candidates: TravelBudgetCandidate[] = [];

  for (const g of groups) {
    if (!g.needsLodging || g.lodgingPayer !== 'couple' || !(g.lodgingCost > 0)) continue;
    const tag = `[travel-group:${g.id}]`;
    const alreadySynced =
      Boolean(g.budgetSyncedLodgingId && existingIds.has(g.budgetSyncedLodgingId)) ||
      existingNotes.some((n) => n.includes(tag));

    candidates.push({
      sourceType: 'lodging',
      sourceId: g.id,
      category: 'ที่พัก',
      title: `ค่าที่พักญาติ: ${g.groupName}${g.hotelName ? ` (${g.hotelName})` : ''}`.slice(0, 200),
      amount: Math.round(g.lodgingCost),
      notes: `${tag} ${g.roomDetail ? `ห้อง: ${g.roomDetail}` : ''}`.trim().slice(0, 1000),
      alreadySynced,
    });
  }

  for (const s of shuttles) {
    if (s.payer !== 'couple' || !(s.cost > 0)) continue;
    const tag = `[shuttle:${s.id}]`;
    const alreadySynced =
      Boolean(s.budgetSyncedId && existingIds.has(s.budgetSyncedId)) ||
      existingNotes.some((n) => n.includes(tag));

    candidates.push({
      sourceType: 'shuttle',
      sourceId: s.id,
      category: 'เดินทาง',
      title: `รถรับส่งญาติ: ${s.origin} → ${s.destination} (${s.time})`.slice(0, 200),
      amount: Math.round(s.cost),
      notes: `${tag} ${s.driverOrCompany ? `ผู้ให้บริการ: ${s.driverOrCompany}` : ''}`.trim().slice(0, 1000),
      alreadySynced,
    });
  }

  return candidates;
}

// ============================================================================
// Feature #7: Shot list ช่างภาพ
// ============================================================================

export function groupPhotoShotsByPhase(
  items: PhotoShotItem[]
): { phase: PhotoShotPhase; label: string; shots: PhotoShotItem[] }[] {
  const regularShots = items
    .filter((i) => i.kind === 'shot')
    .sort((a, b) => a.order - b.order);
  return PHOTO_SHOT_PHASES.map((p) => ({
    phase: p.id,
    label: p.label,
    shots: regularShots.filter((s) => s.phase === p.id),
  }));
}

export function getOrderedFamilySets(items: PhotoShotItem[]): PhotoShotItem[] {
  return items
    .filter((i) => i.kind === 'family-set')
    .sort((a, b) => a.order - b.order);
}

export function resolvePersonPhoneMap(
  guests: Pick<GuestItem, 'name' | 'phone'>[],
  helpers: Pick<HelperItem, 'name' | 'phone'>[]
): Map<string, string> {
  const map = new Map<string, string>();
  for (const g of guests) {
    if (g.name.trim() && g.phone.trim()) {
      map.set(g.name.trim().toLowerCase(), g.phone.trim());
    }
  }
  for (const h of helpers) {
    if (h.name.trim() && h.phone.trim()) {
      map.set(h.name.trim().toLowerCase(), h.phone.trim());
    }
  }
  return map;
}

export function formatPeopleListForOutput(
  people: string[],
  phoneMap: Map<string, string>,
  includePhones: boolean
): string {
  return people
    .map((name) => {
      if (!includePhones) return name;
      const phone = phoneMap.get(name.trim().toLowerCase());
      return phone ? `${name} (${phone})` : name;
    })
    .join(', ');
}

export function buildShotListCsvRows(
  items: PhotoShotItem[],
  guests: Pick<GuestItem, 'name' | 'phone'>[],
  helpers: Pick<HelperItem, 'name' | 'phone'>[],
  includePhones = false
): { headers: string[]; rows: (string | number | boolean)[][] } {
  const phoneMap = resolvePersonPhoneMap(guests, helpers);
  const phaseLabelMap = new Map(PHOTO_SHOT_PHASES.map((p) => [p.id, p.label]));
  const sorted = [...items].sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'shot' ? -1 : 1;
    return a.order - b.order;
  });

  const headers = [
    'ประเภท',
    'ช่วงงาน',
    'ชื่อช็อต / ชุดภาพ',
    'เวลา / พิธี',
    'บุคคลในภาพ',
    'สถานที่',
    'ความสำคัญ',
    'ผู้ช่วยเรียกคิว',
    'หมายเหตุช่างภาพ',
    'สถานะ',
  ];

  const rows = sorted.map((item) => [
    item.kind === 'family-set' ? 'ชุดภาพครอบครัว' : 'Shot list',
    phaseLabelMap.get(item.phase) || item.phase,
    item.title,
    item.ceremonyOrTime || '',
    formatPeopleListForOutput(item.people || [], phoneMap, includePhones),
    item.location || '',
    item.priority === 'must' ? 'ต้องมี' : 'ถ้ามีเวลา',
    item.callerName || '',
    item.photographerNotes || '',
    item.status === 'done' ? 'ถ่ายแล้ว' : 'ยังไม่ถ่าย',
  ]);

  return { headers, rows };
}

// ============================================================================
// Feature #8: ตารางเตรียมตัวเช้าวันงาน (Reverse Timeline Calculation)
// ============================================================================

export const MORNING_PREP_DISCLAIMER = 'ปรับตามที่ตกลงกับช่างแต่งหน้า ช่างทำผม และช่างภาพ';

export function minutesToTime(totalMinutes: number): string {
  const dayMins = 24 * 60;
  const wrapped = ((Math.round(totalMinutes) % dayMins) + dayMins) % dayMins;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  const hhmm = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  if (totalMinutes < 0) {
    return `${hhmm} (คืนก่อนงาน)`;
  }
  return hhmm;
}

export interface ComputedMorningStep {
  item: MorningPrepItem;
  startMinutes: number;
  endMinutes: number;
  bufferEndMinutes: number;
  startTime: string;
  endTime: string;
  bufferEndTime: string;
  totalBlockMinutes: number;
}

export function calculateReverseMorningSchedule(
  items: MorningPrepItem[],
  targetTime: string,
  party: MorningPrepParty
): ComputedMorningStep[] {
  const targetMins = timeToMinutes(targetTime);
  if (targetMins === null) return [];

  const activities = items
    .filter((i) => i.kind === 'activity' && i.party === party)
    .sort((a, b) => a.order - b.order);

  if (activities.length === 0) return [];

  const computed: ComputedMorningStep[] = new Array(activities.length);
  let cursor = targetMins;

  for (let i = activities.length - 1; i >= 0; i -= 1) {
    const act = activities[i];
    const duration = Math.max(0, Math.round(Number(act.durationMinutes) || 0));
    const buffer = Math.max(0, Math.round(Number(act.bufferMinutes) || 0));
    const bufferEndMinutes = cursor;
    const endMinutes = bufferEndMinutes - buffer;
    const startMinutes = endMinutes - duration;
    cursor = startMinutes;

    computed[i] = {
      item: act,
      startMinutes,
      endMinutes,
      bufferEndMinutes,
      startTime: minutesToTime(startMinutes),
      endTime: minutesToTime(endMinutes),
      bufferEndTime: minutesToTime(bufferEndMinutes),
      totalBlockMinutes: duration + buffer,
    };
  }

  return computed;
}

export interface MorningPrepWarning {
  type: 'owner-overlap' | 'before-vendor-ready';
  message: string;
}

export function analyzeMorningPrepWarnings(
  party1Steps: ComputedMorningStep[],
  party2Steps: ComputedMorningStep[],
  party1Name: string,
  party2Name: string,
  vendorReadyTime?: string
): MorningPrepWarning[] {
  const warnings: MorningPrepWarning[] = [];

  // 1. Check same owner overlapping across party1 and party2
  for (const s1 of party1Steps) {
    const o1 = s1.item.owner.trim().toLowerCase();
    if (!o1) continue;
    for (const s2 of party2Steps) {
      const o2 = s2.item.owner.trim().toLowerCase();
      if (!o2 || o1 !== o2) continue;
      if (s1.startMinutes < s2.endMinutes && s2.startMinutes < s1.endMinutes) {
        warnings.push({
          type: 'owner-overlap',
          message: `ผู้รับผิดชอบ/ช่างคนเดียวกัน (“${s1.item.owner.trim()}”) มีคิวซ้อนกันระหว่าง ${party1Name}: ${s1.item.title} (${s1.startTime}–${s1.endTime}) และ ${party2Name}: ${s2.item.title} (${s2.startTime}–${s2.endTime})`,
        });
      }
    }
  }

  // 2. Check activities starting earlier than vendorReadyTime
  const readyMins = vendorReadyTime ? timeToMinutes(vendorReadyTime) : null;
  if (readyMins !== null) {
    const allTagged = [
      ...party1Steps.map((s) => ({ step: s, label: party1Name })),
      ...party2Steps.map((s) => ({ step: s, label: party2Name })),
    ];
    for (const { step, label } of allTagged) {
      if (step.startMinutes < readyMins) {
        warnings.push({
          type: 'before-vendor-ready',
          message: `กิจกรรม “${step.item.title}” (${label}) เริ่มเวลา ${step.startTime} ซึ่งเร็วกว่าเวลาที่ช่างพร้อมให้บริการ (${vendorReadyTime})`,
        });
      }
    }
  }

  return warnings;
}

export interface ShiftedStepPreview {
  itemId: string;
  party: MorningPrepParty;
  partyLabel: string;
  title: string;
  oldStart: string;
  oldEnd: string;
  newStart: string;
  newEnd: string;
}

export function previewShiftedMorningSchedule(
  items: MorningPrepItem[],
  oldTargetTime: string,
  newTargetTime: string,
  party1Name: string,
  party2Name: string
): { deltaMinutes: number; changes: ShiftedStepPreview[] } {
  const oldMins = timeToMinutes(oldTargetTime);
  const newMins = timeToMinutes(newTargetTime);
  const deltaMinutes = oldMins !== null && newMins !== null ? newMins - oldMins : 0;

  const buildDiff = (party: MorningPrepParty, partyLabel: string): ShiftedStepPreview[] => {
    const oldSteps = calculateReverseMorningSchedule(items, oldTargetTime, party);
    const newSteps = calculateReverseMorningSchedule(items, newTargetTime, party);
    const newMap = new Map(newSteps.map((s) => [s.item.id, s]));
    return oldSteps.map((oldStep) => {
      const next = newMap.get(oldStep.item.id);
      return {
        itemId: oldStep.item.id,
        party,
        partyLabel,
        title: oldStep.item.title,
        oldStart: oldStep.startTime,
        oldEnd: oldStep.endTime,
        newStart: next?.startTime || '-',
        newEnd: next?.endTime || '-',
      };
    });
  };

  return {
    deltaMinutes,
    changes: [
      ...buildDiff('party1', party1Name),
      ...buildDiff('party2', party2Name),
    ],
  };
}

export function generateDefaultMorningActivities(
  party: MorningPrepParty
): Omit<MorningPrepItem, 'id' | 'createdAt' | 'updatedAt'>[] {
  return [
    {
      kind: 'activity',
      party,
      title: 'ตื่นนอน อาบน้ำ เตรียมผิว',
      durationMinutes: 30,
      bufferMinutes: 0,
      owner: '',
      location: '',
      itemsNeeded: '',
      notes: '',
      checked: false,
      order: 0,
    },
    {
      kind: 'activity',
      party,
      title: 'แต่งหน้าและทำผม',
      durationMinutes: 90,
      bufferMinutes: 10,
      owner: '',
      location: '',
      itemsNeeded: '',
      notes: '',
      checked: false,
      order: 1,
    },
    {
      kind: 'activity',
      party,
      title: 'รับประทานอาหารเช้า',
      durationMinutes: 20,
      bufferMinutes: 5,
      owner: '',
      location: '',
      itemsNeeded: '',
      notes: '',
      checked: false,
      order: 2,
    },
    {
      kind: 'activity',
      party,
      title: 'แต่งชุดพิธีการและเครื่องประดับ',
      durationMinutes: 30,
      bufferMinutes: 5,
      owner: '',
      location: '',
      itemsNeeded: '',
      notes: '',
      checked: false,
      order: 3,
    },
    {
      kind: 'activity',
      party,
      title: 'ถ่ายภาพช่วงเตรียมตัว',
      durationMinutes: 25,
      bufferMinutes: 5,
      owner: '',
      location: '',
      itemsNeeded: '',
      notes: '',
      checked: false,
      order: 4,
    },
    {
      kind: 'activity',
      party,
      title: 'เดินทางและถึงสถานที่จัดงาน (เตรียมเข้าพิธี)',
      durationMinutes: 25,
      bufferMinutes: 15,
      owner: '',
      location: '',
      itemsNeeded: '',
      notes: '',
      checked: false,
      order: 5,
    },
  ];
}

// ============================================================================
// Feature #9: เอกสารและสิ่งที่ต้องทำหลังแต่ง (Post-Wedding Documents Checklist)
// Strictly NO legal assertions, NO fees, NO ID/passport numbers, NO uploads
// ============================================================================

export const POST_DOCS_DISCLAIMER =
  'รายการนี้เป็นแนวทางเบื้องต้น ขั้นตอนและเอกสารอาจต่างกันตามหน่วยงานและสถานการณ์ โปรดตรวจสอบกับหน่วยงานโดยตรง';

export function generateDefaultPostDocItems(): Omit<
  PostDocItem,
  'id' | 'createdAt' | 'updatedAt'
>[] {
  const templates: { category: PostDocCategory; title: string }[] = [
    { category: 'เปลี่ยนชื่อสกุล (ถ้าต้องการ)', title: 'ตรวจสอบและตัดสินใจการใช้ชื่อสกุลหรือคำนำหน้า' },
    { category: 'ทะเบียนบ้านและสถานภาพ', title: 'ตรวจสอบรายการแก้ไขทะเบียนบ้านและสถานภาพสมรส' },
    { category: 'บัตรประชาชน', title: 'วางแผนทำบัตรประชาชนใหม่ (หากมีการเปลี่ยนข้อมูล)' },
    { category: 'หนังสือเดินทาง/วีซ่า (ถ้ามี)', title: 'ตรวจสอบข้อมูลหนังสือเดินทางหรือวีซ่าที่ใช้งานอยู่' },
    { category: 'ธนาคารและบัตร', title: 'แจ้งปรับปรุงข้อมูลบัญชีธนาคารและบัตรเครดิต/เดบิต' },
    { category: 'ประกัน', title: 'ตรวจสอบชื่อผู้เอาประกันและผู้รับผลประโยชน์ในกรมธรรม์' },
    { category: 'สิทธิ์สวัสดิการและนายจ้าง', title: 'แจ้งฝ่ายบุคคล (HR) และตรวจสอบสิทธิ์สวัสดิการครอบครัว' },
    { category: 'ภาษี', title: 'วางแผนการยื่นภาษีประจำปีและสิทธิ์ลดหย่อนที่เกี่ยวข้อง' },
    { category: 'ยานพาหนะ', title: 'ตรวจสอบข้อมูลใบขับขี่และทะเบียนรถ (หากมีการเปลี่ยนชื่อ/ที่อยู่)' },
    { category: 'ที่อยู่อาศัย/สัญญาเช่า', title: 'อัปเดตสัญญาเช่า ทะเบียนที่อยู่อาศัย หรือค่าน้ำค่าไฟ' },
    { category: 'บัญชีออนไลน์', title: 'อัปเดตข้อมูลผู้ติดต่อฉุกเฉิน อีเมล หรือบัญชีบริการออนไลน์สำคัญ' },
  ];

  return templates.map((t) => ({
    category: t.category,
    title: t.title,
    ownerParty: 'both',
    agency: '',
    requiredDocsText: '',
    dueDate: '',
    status: 'not_prepared',
    officialUrl: '',
    notes: '',
  }));
}

export interface PostDocProgressSummary {
  visibleItems: PostDocItem[];
  total: number;
  notPrepared: number;
  prepared: number;
  done: number;
  percent: number;
  overdueItems: PostDocItem[];
  visibleCategories: PostDocCategory[];
}

export function computePostDocProgress(
  items: PostDocItem[],
  hiddenCategories: string[] = [],
  todayIso?: string
): PostDocProgressSummary {
  const hiddenSet = new Set(hiddenCategories || []);
  const visibleCategories = POST_DOC_CATEGORIES.filter((c) => !hiddenSet.has(c));
  const visibleItems = items.filter((i) => !hiddenSet.has(i.category));

  let notPrepared = 0;
  let prepared = 0;
  let done = 0;
  const overdueItems: PostDocItem[] = [];

  const today =
    todayIso ||
    (() => {
      const now = new Date();
      return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    })();

  for (const item of visibleItems) {
    if (item.status === 'done') done += 1;
    else if (item.status === 'prepared') prepared += 1;
    else notPrepared += 1;

    if (item.dueDate && item.dueDate < today && item.status !== 'done') {
      overdueItems.push(item);
    }
  }

  const total = visibleItems.length;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  return {
    visibleItems,
    total,
    notPrepared,
    prepared,
    done,
    percent,
    overdueItems,
    visibleCategories,
  };
}
