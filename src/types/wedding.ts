export type MemberRole = 'owner' | 'editor' | 'viewer';

export type SpouseNationality = 'thai-thai' | 'thai-foreign' | 'foreign-foreign';

export type TaskPhase =
  | '12+'
  | '6-12'
  | '3-6'
  | '2-3'
  | '1m'
  | '2w'
  | '1w'
  | 'wedding-day'
  | 'post-wedding';

export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high';

export type BudgetCategory =
  | 'สถานที่'
  | 'อาหาร'
  | 'ชุด'
  | 'แต่งหน้าทำผม'
  | 'ช่างภาพ'
  | 'ตกแต่ง'
  | 'การ์ด'
  | 'ของชำร่วย'
  | 'ดนตรี/พิธีกร'
  | 'แหวน'
  | 'สินสอด'
  | 'ของในพิธี'
  | 'ซองและค่าตอบแทน'
  | 'เดินทาง'
  | 'ที่พัก'
  | 'ฮันนีมูน'
  | 'เงินสำรอง';

export type BudgetPayerType = 'party1' | 'party2' | 'joint' | 'sponsor';
export type OutboundEnvelopeStatus = 'not_prepared' | 'prepared' | 'handed';
export type AuspiciousKind = 'auspicious' | 'convenient';
export type CateringGuestBasis = 'attending' | 'invited' | 'custom';

export type GuestTier = 'primary' | 'waitlist';
export type InvitationStatus = 'not_sent' | 'sent' | 'delivered';
export type RsvpStatus = 'pending' | 'attending' | 'declined';
export type VendorBookingStatus = 'researching' | 'contacted' | 'quoted' | 'booked' | 'declined';
export type DayOpKind = 'crew' | 'emergency' | 'packing' | 'backup';
export type PostWeddingKind = 'registration' | 'rental' | 'settlement' | 'thankyou' | 'media';
export type InvitationTheme = 'rose-cream' | 'sage-linen' | 'champagne-ivory' | 'warm-earth';

export type NavSection =
  | 'dashboard'
  | 'checklist'
  | 'ceremonies'
  | 'auspicious'
  | 'decisions'
  | 'budget'
  | 'guests'
  | 'gifts-cards'
  | 'helpers'
  | 'travel-lodging'
  | 'shot-list'
  | 'morning-prep'
  | 'emergency-kit'
  | 'invitation'
  | 'venue-compare'
  | 'vendors'
  | 'wedding-day'
  | 'registration'
  | 'post-wedding'
  | 'audit-log'
  | 'backup'
  | 'team'
  | 'settings';

export type HelperStatus = 'invited' | 'accepted' | 'declined';
export type LodgingPayer = 'couple' | 'guest' | 'family';
export type PhotoShotKind = 'shot' | 'family-set';
export type PhotoShotPhase =
  | 'prep'
  | 'khan-maak'
  | 'ceremony'
  | 'family'
  | 'reception'
  | 'closing';
export type PhotoPriority = 'must' | 'nice';
export type PhotoShotStatus = 'pending' | 'done';
export type MorningPrepKind = 'activity' | 'packing';
export type MorningPrepParty = 'party1' | 'party2';
export type PostDocStatus = 'not_prepared' | 'prepared' | 'done';
export type PostDocOwnerParty = 'party1' | 'party2' | 'both';
export type PostDocCategory =
  | 'เปลี่ยนชื่อสกุล (ถ้าต้องการ)'
  | 'ทะเบียนบ้านและสถานภาพ'
  | 'บัตรประชาชน'
  | 'หนังสือเดินทาง/วีซ่า (ถ้ามี)'
  | 'ธนาคารและบัตร'
  | 'ประกัน'
  | 'สิทธิ์สวัสดิการและนายจ้าง'
  | 'ภาษี'
  | 'ยานพาหนะ'
  | 'ที่อยู่อาศัย/สัญญาเช่า'
  | 'บัญชีออนไลน์';

export type FontScale = 'sm' | 'md' | 'lg' | 'xl';

export type DecisionCategory =
  | 'สถานที่'
  | 'อาหาร'
  | 'สินสอด'
  | 'พิธี'
  | 'แขก'
  | 'ผู้ให้บริการ'
  | 'อื่น ๆ';

export type DecisionStatus = 'not_started' | 'waiting' | 'decided' | 'cancelled';
export type DecisionImpact = 'งบ' | 'วันงาน' | 'รายชื่อแขก';

export interface DecisionOption {
  id: string;
  name: string;
  pros: string;
  cons: string;
  estimatedCost: number;
  link: string;
}

export interface DecisionUpdateEntry {
  id: string;
  date: string; // YYYY-MM-DD
  note: string;
}

export interface DecisionItem {
  id: string;
  title: string;
  description: string;
  category: DecisionCategory;
  waitingOn: string;
  owner: string;
  dueDate: string; // YYYY-MM-DD or ''
  priority: TaskPriority;
  impacts: DecisionImpact[];
  options: DecisionOption[];
  status: DecisionStatus;
  resolutionSummary: string;
  decidedDate: string; // YYYY-MM-DD or ''
  decidedBy: string;
  followUpCreatedRef: string;
  updates: DecisionUpdateEntry[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EmergencyKitItem {
  id: string;
  category: string;
  name: string;
  prepared: boolean;
  holder: string;
  notes: string;
  order: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type GiftTrackerKind = 'invitation_card' | 'favor' | 'souvenir';
export type GiftCountBasis = 'families' | 'heads_attending' | 'heads_all' | 'guests_primary';

export interface GiftTrackerItem {
  id: string;
  kind: GiftTrackerKind;
  name: string;
  vendorName: string;
  orderDate: string;
  expectedReceiveDate: string;
  orderedQty: number;
  unitPrice: number;
  receivedQty: number;
  distributedQty: number;
  countBasis: GiftCountBasis;
  notes: string;
  budgetSyncedId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AuditCategory =
  | 'budget'
  | 'outbound-envelopes'
  | 'guests'
  | 'guest-envelopes'
  | 'vendors'
  | 'auspicious'
  | 'decisions'
  | 'members'
  | 'gifts-cards'
  | 'emergency-kit'
  | 'venue-compare'
  | 'backup-restore';

export type AuditAction = 'create' | 'update' | 'delete' | 'revert';

export interface AuditFieldChange {
  field: string;
  label: string;
  before: string;
  after: string;
}

export interface AuditLogItem {
  id: string;
  actorUid: string;
  actorName: string;
  actorEmail: string;
  category: AuditCategory;
  collectionName: string;
  entityId: string;
  entityLabel: string;
  action: AuditAction;
  changes: AuditFieldChange[];
  beforeSnapshot: Record<string, unknown> | null;
  afterSnapshot: Record<string, unknown> | null;
  revertedFromLogId: string;
  createdAtMs: number;
  createdAt?: unknown;
}

export interface CateringExtraCost {
  id: string;
  label: string;
  amount: number;
}

export interface CateringCalcConfig {
  pricePerTable: number;
  seatsPerTable: number;
  reserveTables: number;
  serviceChargePct: number;
  vatPct: number;
  priceIncludesServiceAndVat: boolean;
  beverageCost: number;
  corkageCost: number;
  extraCosts: CateringExtraCost[];
  depositPaid: number;
  guestBasis: CateringGuestBasis;
  customGuestCount: number;
}

export interface UserMembership {
  weddingId: string;
  role: MemberRole;
  coupleNames: string;
  weddingDate: string;
  joinedAt?: unknown;
}

export interface WeddingDoc {
  id: string;
  coupleNames: string;
  party1Name?: string;
  party2Name?: string;
  defaultSplitParty1Pct?: number;
  categorySplitOverrides?: Record<string, number>;
  cateringCalc?: CateringCalcConfig;
  weddingDate: string; // YYYY-MM-DD or ''
  weddingDateTBD: boolean;
  venueName: string;
  venueAddress: string;
  totalBudget: number;
  estimatedGuests: number;
  spouseNationality: SpouseNationality;
  selectedCeremonies: string[];
  photoCautionNotes?: string;
  morningTargetTime?: string; // HH:MM
  morningSourceAuspiciousId?: string;
  morningVendorReadyTime?: string; // HH:MM
  hiddenPostDocCategories?: string[];
  lastBackupAt?: string; // ISO string
  backupReminderDismissedAt?: string; // ISO string
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WeddingMember {
  id: string;
  userId: string;
  email: string;
  displayName: string;
  role: MemberRole;
  inviteCode?: string;
  addedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InviteCodeDoc {
  id: string;
  weddingId: string;
  ownerId: string;
  coupleNames: string;
  role: 'editor' | 'viewer';
  label: string;
  active: boolean;
  createdAt?: unknown;
}

export interface TaskItem {
  id: string;
  title: string;
  phase: TaskPhase;
  dueDate: string;
  assignee: string;
  status: TaskStatus;
  priority: TaskPriority;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CeremonyStep {
  id: string;
  title: string;
  done: boolean;
}

export interface CeremonyPrepItem {
  id: string;
  name: string;
  responsible: string;
  done: boolean;
}

export interface CeremonyParticipant {
  id: string;
  role: string;
  name: string;
}

export interface SinsodItem {
  id: string;
  name: string;
  amountOrDetail: string;
  prepared: boolean;
}

export interface ElderGiftEntry {
  id: string;
  elderName: string;
  giftItem: string;
  offeringItem: string;
  prepared: boolean;
}

export interface CeremonyItem {
  id: string;
  type: string;
  title: string;
  enabled: boolean;
  timeStart: string;
  timeEnd: string;
  location: string;
  gateEnvelopeCount: number;
  steps: CeremonyStep[];
  itemsToPrepare: CeremonyPrepItem[];
  participants: CeremonyParticipant[];
  sinsodItems: SinsodItem[];
  elderGifts: ElderGiftEntry[];
  notes: string;
  order: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentInstallment {
  id: string;
  label: string;
  amount: number;
  dueDate: string;
  paid: boolean;
  payer: string;
  payerType?: BudgetPayerType;
  payerDetail?: string;
}

export interface BudgetItem {
  id: string;
  category: BudgetCategory;
  title: string;
  estimatedAmount: number;
  actualAmount: number;
  paidAmount: number;
  payer: string;
  payerType?: BudgetPayerType;
  payerDetail?: string;
  splitParty1Pct?: number | null;
  dueDate: string;
  vendorName: string;
  notes: string;
  installments: PaymentInstallment[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OutboundEnvelopeItem {
  id: string;
  recipient: string;
  category: string;
  quantity: number;
  amountPerEnvelope: number;
  preparer: string;
  holder: string;
  ceremonyPhase: string;
  status: OutboundEnvelopeStatus;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuspiciousItem {
  id: string;
  ceremonyId: string;
  ceremonyTitle: string;
  date: string; // YYYY-MM-DD
  timeStart: string; // HH:MM
  timeEnd: string; // HH:MM or ''
  kind: AuspiciousKind;
  location: string;
  advisor: string;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GuestItem {
  id: string;
  name: string;
  nickname: string;
  familyName: string;
  group: string;
  side: string;
  tier: GuestTier;
  phone: string;
  mailingAddress: string;
  companions: number;
  childrenCount: number;
  dietaryRestrictions: string;
  invitationStatus: InvitationStatus;
  rsvpStatus: RsvpStatus;
  attendingCeremonies: string[];
  tableId: string;
  envelopeAmount: number;
  giftDescription: string;
  thankYouSent: boolean;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SeatingTable {
  id: string;
  name: string;
  capacity: number;
  zone: string;
  order: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VendorQuestion {
  id: string;
  question: string;
  answer: string;
  asked: boolean;
}

export interface VendorItem {
  id: string;
  category: BudgetCategory;
  name: string;
  contactName: string;
  phone: string;
  lineId: string;
  quoteAmount: number;
  depositAmount: number;
  bookingStatus: VendorBookingStatus;
  contractUrl: string;
  cancellationPolicy: string;
  packageDetails: string;
  pros: string;
  cons: string;
  questions: VendorQuestion[];
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type VenueComparisonStatus =
  | 'considering'
  | 'visited'
  | 'shortlisted'
  | 'selected'
  | 'rejected';

export type VenueInclusionCategory =
  | 'food'
  | 'mc_av'
  | 'ceremony_steps'
  | 'ceremony_items'
  | 'decor'
  | 'facilities';

export type VenueInclusionStatus = 'included' | 'addon' | 'missing' | 'not_needed';

export interface VenueInclusionEntry {
  id: string;
  category: VenueInclusionCategory;
  name: string;
  status: VenueInclusionStatus;
  extraCost: number;
  note: string;
}

export interface VenueExtraFee {
  id: string;
  label: string;
  amount: number;
}

export interface VenueComparisonItem {
  id: string;
  name: string;
  packageName: string;
  location: string;
  status: VenueComparisonStatus;
  contactName: string;
  phone: string;
  websiteUrl: string;
  maxCapacity: number;
  parkingSpaces: string;
  timeSlotLabel: string;
  setupTime: string;
  eventStartTime: string;
  eventEndTime: string;
  includedHours: number;
  overtimeRatePerHour: number;
  estimatedOvertimeHours: number;
  foodStyle: string;
  foodSummary: string;
  basePrice: number;
  priceIsPlusPlus: boolean;
  serviceChargePct: number;
  vatPct: number;
  includedGuests: number;
  extraGuestPrice: number;
  depositAmount: number;
  inclusions: VenueInclusionEntry[];
  extraFees: VenueExtraFee[];
  pros: string;
  cons: string;
  notes: string;
  budgetSyncedId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ScheduleItem {
  id: string;
  timeStart: string;
  timeEnd: string;
  title: string;
  location: string;
  owner: string;
  notes: string;
  order: number;
  sourceAuspiciousId?: string;
  importedTimeStart?: string;
  importedTimeEnd?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DayOpItem {
  id: string;
  kind: DayOpKind;
  title: string;
  detail: string;
  phone: string;
  checked: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PostWeddingItem {
  id: string;
  kind: PostWeddingKind;
  title: string;
  dueDate: string;
  assignee: string;
  done: boolean;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

// Feature #5: ทีมผู้ช่วยงาน (Internal Helpers Roster — no login required)
export interface HelperItem {
  id: string;
  name: string;
  side: string;
  role: string;
  phone: string;
  duties: string;
  meetingTime: string; // HH:MM
  meetingEndTime: string; // HH:MM or ''
  meetingPoint: string;
  dressCode: string;
  status: HelperStatus;
  ceremonyIds: string[];
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

// Feature #6: ที่พักและการเดินทางของญาติต่างจังหวัด
export interface TravelGroupItem {
  id: string;
  groupName: string;
  linkedGuestIds: string[];
  adultsCount: number;
  childrenCount: number;
  needsLodging: boolean;
  hotelName: string;
  roomDetail: string;
  checkInDate: string; // YYYY-MM-DD or ''
  checkOutDate: string; // YYYY-MM-DD or ''
  lodgingCost: number;
  lodgingPayer: LodgingPayer;
  travelMethod: string;
  arrivalDate: string; // YYYY-MM-DD or ''
  arrivalTime: string; // HH:MM or ''
  arrivalLocation: string;
  needsShuttle: boolean;
  vehiclePlateParking: string;
  caretakerHelperId: string;
  caretakerName: string;
  specialNeeds: string[];
  notes: string;
  budgetSyncedLodgingId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ShuttleItem {
  id: string;
  date: string; // YYYY-MM-DD or ''
  time: string; // HH:MM
  origin: string;
  destination: string;
  seatCapacity: number;
  driverOrCompany: string;
  driverPhone: string;
  cost: number;
  payer: 'couple' | 'other';
  assignedGroupIds: string[];
  notes: string;
  budgetSyncedId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

// Feature #7: Shot list ช่างภาพ (No photo uploads)
export interface PhotoShotItem {
  id: string;
  kind: PhotoShotKind;
  phase: PhotoShotPhase;
  title: string;
  ceremonyOrTime: string;
  people: string[];
  location: string;
  priority: PhotoPriority;
  photographerNotes: string;
  callerName: string;
  status: PhotoShotStatus;
  order: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

// Feature #8: ตารางเตรียมตัวเช้าวันงาน
export interface MorningPrepItem {
  id: string;
  kind: MorningPrepKind;
  party: MorningPrepParty;
  title: string;
  durationMinutes: number;
  bufferMinutes: number;
  owner: string;
  location: string;
  itemsNeeded: string;
  notes: string;
  checked: boolean;
  order: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

// Feature #9: เอกสารและสิ่งที่ต้องทำหลังแต่ง (Strictly NO ID/passport numbers or document uploads)
export interface PostDocItem {
  id: string;
  category: PostDocCategory;
  title: string;
  ownerParty: PostDocOwnerParty;
  agency: string;
  requiredDocsText: string;
  dueDate: string; // YYYY-MM-DD or ''
  status: PostDocStatus;
  officialUrl: string;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PublicScheduleEntry {
  time: string;
  title: string;
  titleEn: string;
  note: string;
}

export interface PublicInvitationDoc {
  weddingId: string;
  theme: InvitationTheme;
  coupleNames: string;
  coupleNamesEn: string;
  saveTheDateHeadline: string;
  saveTheDateHeadlineEn: string;
  weddingDate: string;
  weddingDateTBD: boolean;
  venueName: string;
  venueNameEn: string;
  venueAddress: string;
  mapUrl: string;
  travelInfoTh: string;
  travelInfoEn: string;
  storyTh: string;
  storyEn: string;
  welcomeMessage: string;
  welcomeMessageEn: string;
  dressCodeTitle: string;
  dressCodeNote: string;
  dressCodeNoteEn: string;
  dressCodeColors: string[];
  coverImageUrl: string;
  galleryUrls: string[];
  schedule: PublicScheduleEntry[];
  rsvpCeremonyOptions: string[];
  rsvpCustomQuestions: string[];
  rsvpDeadline: string;
  rsvpEnabled: boolean;
  guestbookEnabled: boolean;
  giftQrEnabled: boolean;
  giftQrImageUrl: string;
  giftAccountNote: string;
  published: boolean;
  updatedAt?: unknown;
}

export interface PublicRsvpDoc {
  id: string;
  weddingId: string;
  editToken: string;
  lastEditProof: string;
  familyKey: string;
  familyName: string;
  guestName: string;
  familyMembersText: string;
  phone: string;
  attendance: 'attending' | 'declined';
  companions: number;
  childrenCount: number;
  attendingCeremonies: string[];
  dietaryRestrictions: string;
  customAnswers: string[];
  message: string;
  importedToGuests: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GuestbookWishDoc {
  id: string;
  weddingId: string;
  authorName: string;
  message: string;
  createdAt?: unknown;
}

export const FIELD_LIMITS = {
  coupleNames: 160,
  venueName: 200,
  venueAddress: 400,
  title: 240,
  shortText: 120,
  phone: 40,
  notes: 1500,
  longNotes: 2000,
  url: 600,
  maxColors: 6,
  maxGallery: 12,
  maxSchedule: 20,
  maxCeremonyList: 30,
  maxInstallments: 20,
  maxQuestions: 30,
  maxRsvpOptions: 12,
} as const;

export const BUDGET_CATEGORIES: BudgetCategory[] = [
  'สถานที่',
  'อาหาร',
  'ชุด',
  'แต่งหน้าทำผม',
  'ช่างภาพ',
  'ตกแต่ง',
  'การ์ด',
  'ของชำร่วย',
  'ดนตรี/พิธีกร',
  'แหวน',
  'สินสอด',
  'ของในพิธี',
  'ซองและค่าตอบแทน',
  'เดินทาง',
  'ที่พัก',
  'ฮันนีมูน',
  'เงินสำรอง',
];

export const OUTBOUND_ENVELOPE_CATEGORIES: string[] = [
  'ซองพระ',
  'ซองเถ้าแก่',
  'ซองกั้นประตูเงินประตูทอง',
  'ซองพิธีกร',
  'ซองช่างภาพ/วิดีโอ',
  'ซองดนตรี',
  'ซองทีมงานและคนช่วยงาน',
  'ซองรับไหว้',
  'ซองอื่น ๆ',
];

export const TASK_PHASES: { id: TaskPhase; label: string; monthsBefore: number }[] = [
  { id: '12+', label: '12+ เดือน', monthsBefore: 13 },
  { id: '6-12', label: '6–12 เดือน', monthsBefore: 9 },
  { id: '3-6', label: '3–6 เดือน', monthsBefore: 4.5 },
  { id: '2-3', label: '2–3 เดือน', monthsBefore: 2.5 },
  { id: '1m', label: '1 เดือน', monthsBefore: 1 },
  { id: '2w', label: '2 สัปดาห์', monthsBefore: 0.5 },
  { id: '1w', label: '1 สัปดาห์', monthsBefore: 0.25 },
  { id: 'wedding-day', label: 'วันงาน', monthsBefore: 0 },
  { id: 'post-wedding', label: 'หลังงาน', monthsBefore: -0.5 },
];

export const HELPER_ROLES: string[] = [
  'เพื่อนเจ้าบ่าว/เจ้าสาว',
  'ผู้ถือพานขันหมาก',
  'ผู้ช่วยครอบครัว',
  'ผู้ต้อนรับ',
  'ผู้ดูแลผู้ใหญ่',
  'ผู้ดูแลของและซอง',
  'ผู้ประสานงานคิว/ภาพ',
  'บทบาทอื่น ๆ',
];

export const SPECIAL_NEEDS_OPTIONS: string[] = [
  'ผู้สูงอายุ',
  'ผู้ใช้วีลแชร์',
  'ผู้ที่เดินยาก',
  'เด็กเล็ก',
];

export const PHOTO_SHOT_PHASES: { id: PhotoShotPhase; label: string }[] = [
  { id: 'prep', label: 'เตรียมตัว' },
  { id: 'khan-maak', label: 'ขบวนขันหมาก' },
  { id: 'ceremony', label: 'พิธีการ' },
  { id: 'family', label: 'ครอบครัว' },
  { id: 'reception', label: 'งานเลี้ยง' },
  { id: 'closing', label: 'ปิดงาน' },
];

export const POST_DOC_CATEGORIES: PostDocCategory[] = [
  'เปลี่ยนชื่อสกุล (ถ้าต้องการ)',
  'ทะเบียนบ้านและสถานภาพ',
  'บัตรประชาชน',
  'หนังสือเดินทาง/วีซ่า (ถ้ามี)',
  'ธนาคารและบัตร',
  'ประกัน',
  'สิทธิ์สวัสดิการและนายจ้าง',
  'ภาษี',
  'ยานพาหนะ',
  'ที่อยู่อาศัย/สัญญาเช่า',
  'บัญชีออนไลน์',
];

export const VENUE_INCLUSION_CATEGORIES: {
  id: VenueInclusionCategory;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'food', label: 'อาหารและเครื่องดื่ม', shortLabel: 'อาหาร/เครื่องดื่ม' },
  { id: 'mc_av', label: 'พิธีกร นายพิธี และเครื่องเสียง', shortLabel: 'พิธีกร/เครื่องเสียง' },
  { id: 'ceremony_steps', label: 'ขั้นตอนพิธีการที่รองรับ', shortLabel: 'ขั้นตอนพิธีการ' },
  { id: 'ceremony_items', label: 'สิ่งของที่ต้องใช้ในทุกพิธีการ', shortLabel: 'สิ่งของในพิธี' },
  { id: 'decor', label: 'การตกแต่งสถานที่และดอกไม้', shortLabel: 'การตกแต่ง' },
  { id: 'facilities', label: 'ห้องพัก สิ่งอำนวยความสะดวก และสิทธิ์เสริม', shortLabel: 'ห้องพัก/สิทธิ์เสริม' },
];
