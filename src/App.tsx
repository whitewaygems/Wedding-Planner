import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  auth,
  completeRedirectSignIn,
  formatAuthError,
  hasPendingAuthRedirect,
  signInWithGoogle,
  signOutUser,
  testFirestoreConnection,
} from './lib/firebase';
import {
  appendAuditLog,
  batchAddGuests,
  createInviteCode,
  createWeddingWorkspace,
  CreateWeddingInput,
  deleteGuestbookWish,
  deletePublicRsvp,
  deleteSubItem,
  fetchAuditLogsPage,
  fetchPublicGuestbook,
  fetchPublicInvitation,
  joinWeddingByCode,
  loadUserMemberships,
  markRsvpImported,
  postPublicGuestbookWish,
  removeMember,
  restoreWorkspaceFromBackup,
  revokeInviteCode,
  savePublicInvitation,
  saveSubItem,
  SnapshotSyncMeta,
  submitPublicRsvp,
  SubmitRsvpInput,
  subscribePublicInvitation,
  subscribeSubcollection,
  subscribeWeddingDoc,
  updateMemberRole,
  updatePublicRsvp,
  updateWeddingSettings,
  revertSubItem,
  saveResolution,
  WorkspaceState,
} from './lib/weddingService';
import {
  AuditCategory,
  AuditLogItem,
  AuspiciousItem,
  BudgetItem,
  CeremonyItem,
  DayOpItem,
  DecisionItem,
  EmergencyKitItem,
  GiftTrackerItem,
  GuestbookWishDoc,
  GuestItem,
  HelperItem,
  InviteCodeDoc,
  MemberRole,
  MorningPrepItem,
  NavSection,
  OutboundEnvelopeItem,
  PhotoShotItem,
  PostDocItem,
  PostWeddingItem,
  PublicInvitationDoc,
  PublicRsvpDoc,
  ScheduleItem,
  SeatingTable,
  ShuttleItem,
  TaskItem,
  TravelGroupItem,
  UserMembership,
  VendorItem,
  VenueComparisonItem,
  WeddingDoc,
  WeddingMember,
} from './types/wedding';
import {
  generateInitialBudgetItems,
  generateInitialCeremonies,
  generateInitialChecklist,
  generateInitialDayOps,
  generateInitialPostWeddingItems,
  generateInitialPublicSchedule,
  generateInitialSchedule,
  THAI_CEREMONY_TEMPLATES,
} from './data/thaiTemplates';
import { computeAutoSeatingAssignments, generateSecureId } from './utils/thaiFormat';
import {
  applyBackupToLocalState,
  BACKUP_COLLECTION_META,
  RestoreMode,
  WeddingBackupPayload,
} from './utils/backupRestore';
import {
  buildAuditLogDraft,
  checkRevertConflict,
  computeFieldChanges,
  RevertConflictCheck,
} from './utils/auditLog';
import { firestoreMessage } from './utils/firestoreErrors';
import { useFontScale } from './utils/useFontScale';
import { WEDDING_DAY_MODE_SECTIONS } from './utils/weddingUpgradesV3';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell } from './components/AppShell';
import { InlineAlert, LoadingSkeleton } from './components/ui/CommonUI';
import { AuthWelcomeView } from './components/views/AuthWelcomeView';
import { OnboardingView } from './components/views/OnboardingView';
import { DashboardView } from './components/views/DashboardView';
import { ChecklistView } from './components/views/ChecklistView';
import { CeremoniesView } from './components/views/CeremoniesView';
import { AuspiciousScheduleView } from './components/views/AuspiciousScheduleView';
import { BudgetView } from './components/views/BudgetView';
import { GuestsView } from './components/views/GuestsView';
import { HelpersView } from './components/views/HelpersView';
import { TravelLodgingView } from './components/views/TravelLodgingView';
import { ShotListView } from './components/views/ShotListView';
import { MorningPrepView } from './components/views/MorningPrepView';
import { InvitationEditorView } from './components/views/InvitationEditorView';
import { PublicInvitationPage } from './components/views/PublicInvitationPage';
import { VendorsView } from './components/views/VendorsView';
import { VenueComparisonView } from './components/views/VenueComparisonView';
import { WeddingDayView } from './components/views/WeddingDayView';
import { RegistrationView } from './components/views/RegistrationView';
import { PostWeddingView } from './components/views/PostWeddingView';
import { TeamView, WeddingSettingsView } from './components/views/TeamAndSettingsView';
import { BackupView } from './components/views/BackupView';
import { AuditLogView } from './components/views/AuditLogView';
import { DecisionsView } from './components/views/DecisionsView';
import { EmergencyKitView } from './components/views/EmergencyKitView';
import { GiftsCardsView } from './components/views/GiftsCardsView';
import { WeddingDayPrintPack } from './components/views/WeddingDayPrintPack';

const EMPTY_WORKSPACE: WorkspaceState = {
  wedding: null,
  members: [],
  tasks: [],
  ceremonies: [],
  budgetItems: [],
  outboundEnvelopes: [],
  auspiciousItems: [],
  guests: [],
  tables: [],
  vendors: [],
  scheduleItems: [],
  dayOps: [],
  postItems: [],
  helpers: [],
  travelGroups: [],
  shuttles: [],
  photoShots: [],
  morningPrepItems: [],
  postDocItems: [],
  decisions: [],
  emergencyKitItems: [],
  giftTrackers: [],
  venueComparisons: [],
  invitation: null,
  rsvps: [],
  guestbook: [],
};

const AUDITED_COLLECTION_CATEGORY: Partial<Record<string, AuditCategory>> = {
  budgetItems: 'budget',
  outboundEnvelopes: 'outbound-envelopes',
  guests: 'guests',
  vendors: 'vendors',
  venueComparisons: 'venue-compare',
  auspiciousItems: 'auspicious',
  decisions: 'decisions',
  emergencyKitItems: 'emergency-kit',
  giftTrackers: 'gifts-cards',
};

function deriveEntityLabel(collectionName: string, obj: Record<string, unknown> | null): string {
  if (!obj) return collectionName;
  const candidates = ['title', 'name', 'recipient', 'ceremonyTitle', 'groupName', 'label'];
  for (const key of candidates) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim()) return val.trim().slice(0, 180);
  }
  return collectionName;
}

function resolveAuditCategory(
  collectionName: string,
  before: Record<string, unknown> | null,
  after: Record<string, unknown> | null
): AuditCategory | null {
  const base = AUDITED_COLLECTION_CATEGORY[collectionName];
  if (!base) return null;
  if (collectionName === 'guests' && before && after) {
    const changes = computeFieldChanges(before, after);
    if (
      changes.length > 0 &&
      changes.every((c) =>
        ['envelopeAmount', 'giftDescription', 'thankYouSent'].includes(c.field)
      )
    ) {
      return 'guest-envelopes';
    }
  }
  return base;
}

function createLocalTemplateWorkspace(input: CreateWeddingInput): WorkspaceState {
  const weddingId = 'local-preview';
  const wedding: WeddingDoc = {
    id: weddingId,
    coupleNames: input.coupleNames,
    weddingDate: input.weddingDateTBD ? '' : input.weddingDate,
    weddingDateTBD: input.weddingDateTBD,
    venueName: input.venueName,
    venueAddress: input.venueAddress,
    totalBudget: input.totalBudget,
    estimatedGuests: input.estimatedGuests,
    spouseNationality: input.spouseNationality,
    selectedCeremonies: input.selectedCeremonies,
    ownerId: 'local-owner',
  };

  const ceremonyLabels = THAI_CEREMONY_TEMPLATES.filter((c) => input.selectedCeremonies.includes(c.id))
    .map((c) => c.label)
    .slice(0, 12);

  return {
    wedding,
    members: [
      {
        id: 'local-owner',
        userId: 'local-owner',
        email: '',
        displayName: input.coupleNames,
        role: 'owner',
        addedBy: 'local-owner',
      },
    ],
    tasks: generateInitialChecklist(input.selectedCeremonies, wedding.weddingDate).map((t) => ({
      ...t,
      id: generateSecureId(10),
    })),
    ceremonies: generateInitialCeremonies(input.selectedCeremonies, wedding.venueName).map((c) => ({
      ...c,
      id: generateSecureId(10),
    })),
    budgetItems: generateInitialBudgetItems().map((b) => ({
      ...b,
      id: generateSecureId(10),
    })),
    outboundEnvelopes: [],
    auspiciousItems: [],
    guests: [],
    tables: [],
    vendors: [],
    scheduleItems: generateInitialSchedule(input.selectedCeremonies, wedding.venueName).map((s) => ({
      ...s,
      id: generateSecureId(10),
    })),
    dayOps: generateInitialDayOps().map((o) => ({
      ...o,
      id: generateSecureId(10),
    })),
    postItems: generateInitialPostWeddingItems(input.spouseNationality).map((p) => ({
      ...p,
      id: generateSecureId(10),
    })),
    helpers: [],
    travelGroups: [],
    shuttles: [],
    photoShots: [],
    morningPrepItems: [],
    postDocItems: [],
    decisions: [],
    emergencyKitItems: [],
    giftTrackers: [],
    venueComparisons: [],
    invitation: {
      weddingId,
      theme: 'rose-cream',
      coupleNames: wedding.coupleNames,
      coupleNamesEn: '',
      saveTheDateHeadline: 'Save the Date · ขอเรียนเชิญร่วมงานมงคลสมรส',
      saveTheDateHeadlineEn: 'Save the Date · Wedding Invitation',
      weddingDate: wedding.weddingDate,
      weddingDateTBD: wedding.weddingDateTBD,
      venueName: wedding.venueName,
      venueNameEn: '',
      venueAddress: wedding.venueAddress,
      mapUrl: '',
      travelInfoTh: '',
      travelInfoEn: '',
      storyTh: '',
      storyEn: '',
      welcomeMessage: 'ขอเรียนเชิญทุกท่านร่วมเป็นเกียรติและแสดงความยินดีในวันสำคัญของเรา',
      welcomeMessageEn: 'With joyful hearts, we invite you to celebrate our wedding day.',
      dressCodeTitle: 'โทนสีงานแต่งงาน / Dress Code',
      dressCodeNote: 'ครีม ชมพูกุหลาบ เขียวเสจ หรือโทนสุภาพ',
      dressCodeNoteEn: 'Cream, dusty rose, sage green, or soft neutral tones',
      dressCodeColors: ['#F4EFE6', '#D8A7B1', '#8FA992', '#C5B49A'],
      coverImageUrl: '',
      galleryUrls: [],
      schedule: generateInitialPublicSchedule(input.selectedCeremonies),
      rsvpCeremonyOptions: ceremonyLabels.length > 0 ? ceremonyLabels : ['พิธีเช้า', 'งานฉลองมงคลสมรส'],
      rsvpCustomQuestions: [],
      rsvpDeadline: '',
      rsvpEnabled: true,
      guestbookEnabled: true,
      giftQrEnabled: false,
      giftQrImageUrl: '',
      giftAccountNote: '',
      published: false,
    },
    rsvps: [],
    guestbook: [],
  };
}

function WeddingPlannerApp() {
  const urlParams = useMemo(() => new URLSearchParams(window.location.search), []);
  const publicInviteParam = urlParams.get('invite') || urlParams.get('rsvp');
  const autostartParam = urlParams.get('autostart');
  const previewRoleParam = urlParams.get('previewRole');
  const isLocalAutostart = autostartParam === '1' || autostartParam === 'onboarding';

  const { fontScale, setFontScale } = useFontScale();
  const [weddingDayMode, setWeddingDayMode] = useState(false);
  const [budgetInitialTab, setBudgetInitialTab] = useState<'overview' | 'envelopes'>('overview');
  const [printingWeddingPack, setPrintingWeddingPack] = useState(false);

  // Real online/offline & Firestore cache/pending-write tracking
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [hasPendingWrites, setHasPendingWrites] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const pendingSourcesRef = useRef<Record<string, boolean>>({});

  // Paginated Audit Logs (loaded on-demand only when opening Audit Log view)
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [auditCursor, setAuditCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [auditHasMore, setAuditHasMore] = useState(false);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditLoadingMore, setAuditLoadingMore] = useState(false);

  // Public Invitation standalone mode
  const [standalonePublicId, setStandalonePublicId] = useState<string | null>(publicInviteParam);
  const [standaloneInvitation, setStandaloneInvitation] = useState<PublicInvitationDoc | null>(null);
  const [standaloneGuestbook, setStandaloneGuestbook] = useState<GuestbookWishDoc[]>([]);
  const [standaloneLoading, setStandaloneLoading] = useState<boolean>(Boolean(publicInviteParam));
  const [standaloneError, setStandaloneError] = useState<string | null>(null);

  // Preview public invitation from inside workspace
  const [previewingPublic, setPreviewingPublic] = useState(false);

  // Auth & Workspace selection
  const [authReady, setAuthReady] = useState(isLocalAutostart);
  const [redirectResolving, setRedirectResolving] = useState(
    () => !isLocalAutostart && hasPendingAuthRedirect()
  );
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [connectionOffline, setConnectionOffline] = useState(false);

  const [memberships, setMemberships] = useState<UserMembership[]>([]);
  const [membershipsLoaded, setMembershipsLoaded] = useState(isLocalAutostart);
  const [activeWeddingId, setActiveWeddingId] = useState<string | null>(
    autostartParam === '1' ? 'local-preview' : null
  );
  const [showOnboarding, setShowOnboarding] = useState(autostartParam === 'onboarding');
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [postWeddingInitialTab, setPostWeddingInitialTab] = useState<'overview' | 'docs'>('overview');
  const [activeInvites, setActiveInvites] = useState<InviteCodeDoc[]>([]);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [membershipError, setMembershipError] = useState<string | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [workspaceLoadTimedOut, setWorkspaceLoadTimedOut] = useState(false);
  const [reloadSeed, setReloadSeed] = useState(0);

  const [workspace, setWorkspace] = useState<WorkspaceState>(() =>
    autostartParam === '1'
      ? createLocalTemplateWorkspace({
          coupleNames: 'คู่บ่าวสาว (เทมเพลตเริ่มต้น)',
          weddingDate: '2027-02-14',
          weddingDateTBD: false,
          venueName: '',
          venueAddress: '',
          totalBudget: 0,
          estimatedGuests: 0,
          spouseNationality: 'thai-thai',
          selectedCeremonies: [
            'khan-maak',
            'gate-ceremony',
            'engagement',
            'sinsod-counting',
            'rab-wai',
            'rod-nam-sang',
            'reception',
          ],
        })
      : EMPTY_WORKSPACE
  );

  // Track real browser online/offline transitions
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      setConnectionOffline(false);
    };
    const onOffline = () => {
      setIsOnline(false);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Boot connection check & Auth listener
  useEffect(() => {
    if (isLocalAutostart) return;
    testFirestoreConnection().then((ok) => {
      if (!ok) setConnectionOffline(true);
    });
    const redirectSafetyTimer = window.setTimeout(() => {
      setRedirectResolving(false);
    }, 8000);
    completeRedirectSignIn()
      .then((res) => {
        if (res?.user) {
          setUser(res.user);
        }
      })
      .catch((err) => {
        setAuthError(formatAuthError(err));
      })
      .finally(() => {
        window.clearTimeout(redirectSafetyTimer);
        setRedirectResolving(false);
      });
    const authSafetyTimer = window.setTimeout(() => {
      setAuthReady(true);
    }, 10000);
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      window.clearTimeout(authSafetyTimer);
      setUser(fbUser);
      setAuthReady(true);
      if (fbUser) {
        window.clearTimeout(redirectSafetyTimer);
        setRedirectResolving(false);
      }
    });
    return () => {
      window.clearTimeout(redirectSafetyTimer);
      window.clearTimeout(authSafetyTimer);
      unsub();
    };
  }, [isLocalAutostart]);

  // Load standalone public invitation + public guestbook (No login required!)
  useEffect(() => {
    if (!standalonePublicId) return;
    setStandaloneLoading(true);
    setStandaloneError(null);
    Promise.all([
      fetchPublicInvitation(standalonePublicId),
      fetchPublicGuestbook(standalonePublicId).catch(() => []),
    ])
      .then(([docData, wishes]) => {
        setStandaloneInvitation(docData);
        setStandaloneGuestbook(wishes);
        if (!docData) setStandaloneError('ไม่พบข้อมูลการ์ดเชิญจากลิงก์นี้');
      })
      .catch(() => {
        setStandaloneError('ไม่สามารถโหลดการ์ดเชิญได้ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ต');
      })
      .finally(() => setStandaloneLoading(false));
  }, [standalonePublicId]);

  // Load user's wedding memberships after sign-in
  useEffect(() => {
    if (isLocalAutostart || !authReady || !user) {
      if (!isLocalAutostart) {
        setMemberships([]);
        setMembershipsLoaded(false);
        setMembershipError(null);
        setActiveWeddingId(null);
      }
      return;
    }

    let cancelled = false;
    setMembershipsLoaded(false);
    setMembershipError(null);

    const timeoutId = window.setTimeout(() => {
      if (!cancelled) {
        setMembershipsLoaded(true);
        setMembershipError(
          'เชื่อมต่อฐานข้อมูล Cloud Firestore ใช้เวลานานเกินกำหนด กรุณาตรวจสอบอินเทอร์เน็ต หรือตรวจว่าสร้างฐานข้อมูล Firestore และ Publish กฎ firestore.rules ใน Firebase Console แล้ว'
        );
      }
    }, 12000);

    loadUserMemberships(user.uid)
      .then((list) => {
        if (cancelled) return;
        window.clearTimeout(timeoutId);
        setMemberships(list);
        setMembershipsLoaded(true);
        setMembershipError(null);
        if (list.length > 0) {
          const savedId = localStorage.getItem(`wanwiwah_last_${user.uid}`);
          const match = list.find((m) => m.weddingId === savedId) ?? list[0];
          setActiveWeddingId(match.weddingId);
          setShowOnboarding(false);
        } else {
          setActiveWeddingId(null);
          setShowOnboarding(true);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          window.clearTimeout(timeoutId);
          setMembershipsLoaded(true);
          const msg = err instanceof Error ? err.message : String(err);
          if (msg.includes('permission-denied')) {
            setMembershipError(
              'โหลดรายการงานไม่ได้ กรุณาตรวจบัญชีที่ใช้เข้าสู่ระบบและสิทธิ์สมาชิก (permission-denied)'
            );
          } else {
            setMembershipError(
              'ไม่สามารถโหลดรายการงานแต่งงานจาก Cloud Firestore ได้ กรุณาตรวจสอบอินเทอร์เน็ตหรือลองโหลดใหม่อีกครั้ง'
            );
          }
        }
      });

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [isLocalAutostart, authReady, user, reloadSeed]);

  // Scope async results to one user and one wedding, including retries of the same ID.
  const session = useMemo(() => ({}), [user?.uid, activeWeddingId, reloadSeed]);
  const currentSession = useRef(session);
  const [backupReady, setBackupReady] = useState(false);
  React.useLayoutEffect(() => {
    currentSession.current = session;
    if (isLocalAutostart) return;
    setWorkspace(EMPTY_WORKSPACE);
    setLoadingWorkspace(Boolean(user && activeWeddingId));
    setActiveInvites([]);
    setPreviewingPublic(false);
    setAuditLogs([]);
    setAuditCursor(null);
    setAuditHasMore(false);
    setBackupReady(false);
    setHasPendingWrites(false);
    setLastSyncedAt(null);
    pendingSourcesRef.current = {};
    setWorkspaceError(null);
  }, [session, isLocalAutostart]);

  useEffect(() => {
    if (isLocalAutostart || !authReady || !user || !activeWeddingId) return;
    let disposed = false;
    const active = () => !disposed && currentSession.current === session;
    const ready = new Set<string>();
    const required = ['wedding', 'invitation', ...BACKUP_COLLECTION_META.map(m => m.key)];
    setLoadingWorkspace(true);
    setWorkspaceLoadTimedOut(false);
    setWorkspaceError(null);

    const workspaceTimer = window.setTimeout(() => {
      if (!active()) return;
      setWorkspaceLoadTimedOut(true);
      setLoadingWorkspace(false);
      setWorkspaceError(
        'โหลดข้อมูลงานแต่งงานจาก Cloud Firestore ช้าเกินกำหนด กรุณากดลองโหลดใหม่ หรือตรวจสอบสิทธิ์ใน Firebase Console > Firestore Rules'
      );
    }, 12000);

    const onSubError = (source: string) => (err: unknown) => {
      if (!active()) return;
      ready.delete(source);
      if (required.includes(source)) setBackupReady(false);
      const path = source === 'wedding' ? 'weddings' : source === 'invitation' ? 'publicInvitations' : source;
      setWorkspaceError(firestoreMessage(err, 'list', path));
    };

    const reportMeta = (sourceKey: string) => (meta: SnapshotSyncMeta) => {
      if (!active()) return;
      if (meta.fromCache || meta.hasPendingWrites) ready.delete(sourceKey);
      else ready.add(sourceKey);
      setBackupReady(required.every(key => ready.has(key)));
      pendingSourcesRef.current[sourceKey] = meta.hasPendingWrites;
      const anyPending = Object.values(pendingSourcesRef.current).some(Boolean);
      setHasPendingWrites(anyPending);
      if (!meta.fromCache && !meta.hasPendingWrites) {
        setLastSyncedAt(Date.now());
      }
    };

    const unsubs = [
      subscribeWeddingDoc(
        activeWeddingId,
        (w) => {
          if (!active()) return;
          window.clearTimeout(workspaceTimer);
          setWorkspace((prev) => ({ ...prev, wedding: w }));
          setLoadingWorkspace(false);
          setWorkspaceLoadTimedOut(false);
          if (!w) {
            setWorkspaceError('ไม่พบข้อมูลงานแต่งงานนี้ในฐานข้อมูล หรืออาจถูกลบไปแล้ว');
          }
        },
        (err) => {
          if (!active()) return;
          window.clearTimeout(workspaceTimer);
          setWorkspace(EMPTY_WORKSPACE);
          setLoadingWorkspace(false);
          onSubError('wedding')(err);
        },
        reportMeta('wedding')
      ),
      // Backups and replacement previews must cover the entire private workspace.
      ...['members' as const, ...BACKUP_COLLECTION_META.map(m => m.key)].map(key =>
        subscribeSubcollection<WorkspaceState[typeof key][number]>(
          `weddings/${activeWeddingId}/${key}`,
          null,
          rows => {
            if (active()) setWorkspace(prev => ({ ...prev, [key]: rows }));
          },
          err => {
            if (!active()) return;
            setWorkspace(prev => ({ ...prev, [key]: [] }));
            onSubError(key)(err);
          },
          reportMeta(key)
        )
      ),
      subscribePublicInvitation(
        activeWeddingId,
        invitation => { if (active()) setWorkspace(prev => ({ ...prev, invitation })); },
        onSubError('invitation'),
        reportMeta('invitation')
      ),
      subscribeSubcollection<PublicRsvpDoc>(
        `publicInvitations/${activeWeddingId}/rsvps`,
        300,
        rsvps => { if (active()) setWorkspace(prev => ({ ...prev, rsvps })); },
        onSubError('rsvps')
      ),
      subscribeSubcollection<GuestbookWishDoc>(
        `publicInvitations/${activeWeddingId}/guestbook`,
        100,
        guestbook => { if (active()) setWorkspace(prev => ({ ...prev, guestbook })); },
        onSubError('guestbook')
      ),
    ];

    return () => {
      disposed = true;
      window.clearTimeout(workspaceTimer);
      unsubs.forEach((fn) => fn());
    };
  }, [isLocalAutostart, authReady, user, activeWeddingId, session]);

  const currentUserId = isLocalAutostart ? 'local-owner' : user?.uid ?? '';
  const currentUserDisplayName = isLocalAutostart
    ? workspace.wedding?.coupleNames || 'คู่บ่าวสาว'
    : user?.displayName || user?.email || 'คู่บ่าวสาว';
  const currentUserEmail = isLocalAutostart ? 'owner@local.preview' : user?.email || '';

  const currentRole: MemberRole = useMemo(() => {
    if (isLocalAutostart) {
      if (previewRoleParam === 'viewer' || previewRoleParam === 'editor') {
        return previewRoleParam;
      }
      return 'owner';
    }
    const member = workspace.members.find((m) => m.userId === currentUserId);
    if (member) return member.role;
    return 'viewer';
  }, [isLocalAutostart, previewRoleParam, workspace.members, workspace.wedding, currentUserId]);

  const canEdit = currentRole === 'owner' || currentRole === 'editor';
  const isOwner = currentRole === 'owner';

  // On-demand paginated Audit Logs fetch (only when opening Audit Log tab & user is owner/editor)
  const loadAuditLogs = useCallback(
    async (reset: boolean) => {
      if (isLocalAutostart || !activeWeddingId || currentRole === 'viewer') return;
      if (reset) {
        setAuditLoading(true);
      } else {
        setAuditLoadingMore(true);
      }
      try {
        const res = await fetchAuditLogsPage(
          activeWeddingId,
          25,
          reset ? null : auditCursor
        );
        if (currentSession.current !== session) return;
        setAuditLogs((prev) => (reset ? res.items : [...prev, ...res.items]));
        setAuditCursor(res.lastDoc);
        setAuditHasMore(res.hasMore);
      } catch (err) {
        if (currentSession.current === session) setWorkspaceError('โหลดประวัติการแก้ไขไม่สำเร็จ กรุณาลองใหม่');
      } finally {
        setAuditLoading(false);
        setAuditLoadingMore(false);
      }
    },
    [isLocalAutostart, activeWeddingId, currentRole, auditCursor, session]
  );

  useEffect(() => {
    if (activeSection === 'audit-log' && !isLocalAutostart && activeWeddingId && currentRole !== 'viewer') {
      loadAuditLogs(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSection, activeWeddingId, currentRole, isLocalAutostart]);

  // Standalone public invitation route (no login needed!)
  if (standalonePublicId) {
    return (
      <PublicInvitationPage
        invitation={standaloneInvitation}
        guestbook={standaloneGuestbook}
        loading={standaloneLoading}
        error={standaloneError}
        onSubmitRsvp={submitPublicRsvp}
        onUpdateRsvp={updatePublicRsvp}
        onPostGuestbookWish={async (wId, authorName, message) => {
          const created = await postPublicGuestbookWish(wId, authorName, message);
          setStandaloneGuestbook((prev) => [created, ...prev]);
        }}
        onBackToApp={() => {
          setStandalonePublicId(null);
          window.history.replaceState({}, '', '/');
        }}
      />
    );
  }

  // Preview public invitation from inside workspace (works even before publishing!)
  if (previewingPublic && workspace.wedding) {
    return (
      <PublicInvitationPage
        invitation={workspace.invitation}
        guestbook={workspace.guestbook}
        loading={false}
        error={null}
        isPreview
        onSubmitRsvp={async (wId, input) => {
          if (isLocalAutostart) {
            const rsvpId = generateSecureId(18);
            const editToken = generateSecureId(28);
            setWorkspace((prev) => ({
              ...prev,
              rsvps: [
                ...prev.rsvps,
                {
                  id: rsvpId,
                  weddingId: wId,
                  editToken,
                  lastEditProof: '',
                  ...input,
                  importedToGuests: false,
                },
              ],
            }));
            return { rsvpId, editToken };
          }
          return submitPublicRsvp(wId, input);
        }}
        onUpdateRsvp={async (wId, rsvpId, editToken, input) => {
          if (isLocalAutostart) {
            const nextToken = generateSecureId(28);
            setWorkspace((prev) => ({
              ...prev,
              rsvps: prev.rsvps.map((r) =>
                r.id === rsvpId && r.editToken === editToken
                  ? { ...r, ...input, editToken: nextToken, lastEditProof: editToken }
                  : r
              ),
            }));
            return { editToken: nextToken };
          }
          return updatePublicRsvp(wId, rsvpId, editToken, input);
        }}
        onPostGuestbookWish={async (wId, authorName, message) => {
          if (isLocalAutostart) {
            const wish: GuestbookWishDoc = {
              id: generateSecureId(14),
              weddingId: wId,
              authorName,
              message,
            };
            setWorkspace((prev) => ({ ...prev, guestbook: [wish, ...prev.guestbook] }));
            return;
          }
          await postPublicGuestbookWish(wId, authorName, message);
        }}
        onBackToApp={() => setPreviewingPublic(false)}
      />
    );
  }

  if (!authReady || redirectResolving) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center p-6">
        <div className="max-w-lg w-full space-y-3">
          {redirectResolving && (
            <p className="text-sm text-center text-[#6B6058]">กำลังยืนยันการเข้าสู่ระบบ Google...</p>
          )}
          <LoadingSkeleton rows={3} />
        </div>
      </div>
    );
  }

  if (!isLocalAutostart && !user) {
    return (
      <AuthWelcomeView
        loading={redirectResolving}
        error={authError}
        onSignIn={async () => {
          setAuthError(null);
          try {
            await signInWithGoogle();
          } catch (err) {
            setAuthError(formatAuthError(err));
          }
        }}
      />
    );
  }

  if (!membershipsLoaded) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] p-6 max-w-4xl mx-auto space-y-4">
        <p className="text-sm text-[#6B6058]">กำลังโหลดข้อมูลบัญชีและรายการงานแต่งงานของคุณ...</p>
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (membershipError) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-[#E6DDD1] rounded-2xl p-6 space-y-4 shadow-xs">
          <h1 className="font-serif text-xl font-semibold text-[#2C2623]">
            ไม่สามารถโหลดข้อมูลงานแต่งงานได้
          </h1>
          <InlineAlert tone="error" message={membershipError} />
          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setReloadSeed((v) => v + 1)}
              className="px-4 py-2.5 rounded-xl bg-[#964B5B] text-white text-sm font-medium min-h-[44px]"
            >
              ลองโหลดใหม่
            </button>
            <button
              type="button"
              onClick={() => {
                setMembershipError(null);
                setShowOnboarding(true);
              }}
              className="px-4 py-2.5 rounded-xl bg-white border border-[#DDD3C5] text-[#2C2623] text-sm font-medium min-h-[44px]"
            >
              สร้างงานแต่งใหม่ / กรอกรหัสคำเชิญ
            </button>
            <button
              type="button"
              onClick={() => {
                if (!isLocalAutostart) signOutUser();
              }}
              className="px-4 py-2.5 rounded-xl text-[#6B6058] text-sm font-medium min-h-[44px]"
            >
              ออกจากระบบ
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (showOnboarding || !activeWeddingId) {
    return (
      <OnboardingView
        userDisplayName={currentUserDisplayName}
        hasExistingWorkspaces={memberships.length > 0}
        onCancel={() => setShowOnboarding(false)}
        onSignOut={() => {
          if (!isLocalAutostart) signOutUser();
        }}
        onCreateWedding={async (input) => {
          if (isLocalAutostart) {
            const localWs = createLocalTemplateWorkspace(input);
            setWorkspace(localWs);
            setActiveWeddingId(localWs.wedding!.id);
            setShowOnboarding(false);
            setActiveSection('dashboard');
            return;
          }
          if (!user) return;
          const newId = await createWeddingWorkspace(
            {
              uid: user.uid,
              email: user.email || '',
              displayName: user.displayName || 'คู่บ่าวสาว',
            },
            input
          );
          const refreshed = await loadUserMemberships(user.uid);
          setMemberships(refreshed);
          setActiveWeddingId(newId);
          localStorage.setItem(`wanwiwah_last_${user.uid}`, newId);
          setShowOnboarding(false);
          setActiveSection('dashboard');
        }}
        onJoinByCode={async (code) => {
          if (isLocalAutostart || !user) {
            throw new Error('กรุณาเข้าสู่ระบบด้วย Google เพื่อเข้าร่วมงานด้วยรหัสคำเชิญ');
          }
          const res = await joinWeddingByCode(
            {
              uid: user.uid,
              email: user.email || '',
              displayName: user.displayName || 'ผู้ช่วยงาน',
            },
            code
          );
          const refreshed = await loadUserMemberships(user.uid);
          setMemberships(refreshed);
          setActiveWeddingId(res.weddingId);
          localStorage.setItem(`wanwiwah_last_${user.uid}`, res.weddingId);
          setShowOnboarding(false);
          setActiveSection('dashboard');
        }}
      />
    );
  }

  if (loadingWorkspace && !workspace.wedding) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] p-6 max-w-5xl mx-auto space-y-4">
        <p className="text-sm text-[#6B6058]">กำลังเปิดพื้นที่วางแผนงานแต่งงานของคุณ...</p>
        <LoadingSkeleton rows={5} />
      </div>
    );
  }

  if (!workspace.wedding || workspaceLoadTimedOut) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-[#E6DDD1] rounded-2xl p-6 space-y-4 shadow-xs">
          <h1 className="font-serif text-xl font-semibold text-[#2C2623]">
            ไม่สามารถเปิดพื้นที่งานแต่งงานนี้ได้
          </h1>
          <InlineAlert
            tone="error"
            message={
              workspaceError ||
              'ไม่พบข้อมูลงานแต่งงาน หรือบัญชีนี้ไม่มีสิทธิ์เข้าถึง กรุณาลองโหลดใหม่หรือสร้างงานแต่งงานใหม่'
            }
          />
          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setReloadSeed((v) => v + 1)}
              className="px-4 py-2.5 rounded-xl bg-[#964B5B] text-white text-sm font-medium min-h-[44px]"
            >
              ลองโหลดใหม่
            </button>
            <button
              type="button"
              onClick={() => setShowOnboarding(true)}
              className="px-4 py-2.5 rounded-xl bg-white border border-[#DDD3C5] text-[#2C2623] text-sm font-medium min-h-[44px]"
            >
              สร้างงานแต่งใหม่ / กรอกรหัสคำเชิญ
            </button>
            <button
              type="button"
              onClick={() => {
                if (!isLocalAutostart) signOutUser();
              }}
              className="px-4 py-2.5 rounded-xl text-[#6B6058] text-sm font-medium min-h-[44px]"
            >
              ออกจากระบบ
            </button>
          </div>
        </div>
      </div>
    );
  }

  const wedding = workspace.wedding;

  const recordAudit = async (params: {
    category: AuditCategory;
    collectionName: string;
    entityId: string;
    entityLabel: string;
    action: AuditLogItem['action'];
    before?: Record<string, unknown> | null;
    after?: Record<string, unknown> | null;
    revertedFromLogId?: string;
  }) => {
    if (!canEdit) return;
    const draft = buildAuditLogDraft({
      actor: {
        uid: currentUserId || 'local-owner',
        name: currentUserDisplayName,
        email: currentUserEmail,
      },
      ...params,
    });
    if (!draft) return;

    if (isLocalAutostart) {
      const localEntry: AuditLogItem = { id: generateSecureId(14), ...draft };
      setAuditLogs((prev) => [localEntry, ...prev]);
      return;
    }
    const newId = await appendAuditLog(wedding.id, draft);
    if (currentSession.current !== session) return;
    if (!newId) setWorkspaceError('บันทึกข้อมูลแล้ว แต่บันทึกประวัติการแก้ไขไม่ได้ กรุณาอย่ากดบันทึกซ้ำ');
    if (newId && activeSection === 'audit-log') {
      setAuditLogs((prev) => [{ id: newId, ...draft }, ...prev]);
    }
  };

  const mutateSubReturningId = async <T extends { id: string }>(
    key: keyof WorkspaceState,
    subName: string,
    id: string | null,
    data: Omit<T, 'id' | 'createdAt' | 'updatedAt'>,
    options?: { skipAudit?: boolean }
  ): Promise<string> => {
    const existingList = (workspace[key] as unknown as T[]) || [];
    const existingBefore = id ? existingList.find((item) => item.id === id) || null : null;

    let targetId: string;
    if (isLocalAutostart) {
      targetId = id || generateSecureId(12);
      setWorkspace((prev) => {
        const list = prev[key] as unknown as T[];
        const nextList = id
          ? list.map((item) => (item.id === id ? ({ ...item, ...data } as T) : item))
          : [...list, { id: targetId, ...data } as T];
        return { ...prev, [key]: nextList };
      });
    } else {
      targetId = await saveSubItem(wedding.id, subName, id, data as Record<string, unknown>);
    }

    if (!options?.skipAudit) {
      const beforeObj = existingBefore as unknown as Record<string, unknown> | null;
      const afterObj = data as unknown as Record<string, unknown>;
      const auditCat = resolveAuditCategory(subName, beforeObj, afterObj);
      if (auditCat) {
        await recordAudit({
          category: auditCat,
          collectionName: subName,
          entityId: targetId,
          entityLabel: deriveEntityLabel(subName, afterObj || beforeObj),
          action: id ? 'update' : 'create',
          before: beforeObj,
          after: afterObj,
        });
      }
    }

    return targetId;
  };

  const mutateSub = async <T extends { id: string }>(
    key: keyof WorkspaceState,
    subName: string,
    id: string | null,
    data: Omit<T, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<void> => {
    await mutateSubReturningId<T>(key, subName, id, data);
  };

  const removeSub = async <T extends { id: string }>(
    key: keyof WorkspaceState,
    subName: string,
    id: string
  ) => {
    const existingList = (workspace[key] as unknown as T[]) || [];
    const existingBefore = existingList.find((item) => item.id === id) || null;

    if (isLocalAutostart) {
      setWorkspace((prev) => {
        const list = prev[key] as unknown as T[];
        return { ...prev, [key]: list.filter((item) => item.id !== id) };
      });
    } else {
      await deleteSubItem(wedding.id, subName, id);
    }

    const beforeObj = existingBefore as unknown as Record<string, unknown> | null;
    const auditCat = resolveAuditCategory(subName, beforeObj, null);
    if (auditCat && beforeObj) {
      await recordAudit({
        category: auditCat,
        collectionName: subName,
        entityId: id,
        entityLabel: deriveEntityLabel(subName, beforeObj),
        action: 'delete',
        before: beforeObj,
        after: null,
      });
    }
  };

  const updateWeddingPartial = async (
    updates: Parameters<typeof updateWeddingSettings>[2]
  ) => {
    if (isLocalAutostart) {
      setWorkspace((prev) =>
        prev.wedding ? { ...prev, wedding: { ...prev.wedding, ...updates } } : prev
      );
      return;
    }
    await updateWeddingSettings(wedding.id, currentUserId, updates);
  };

  const handleCheckRevertConflict = (entry: AuditLogItem): RevertConflictCheck => {
    const colKey = entry.collectionName as keyof WorkspaceState;
    const list = workspace[colKey];
    const currentLiveDoc = Array.isArray(list)
      ? ((list as { id: string }[]).find((x) => x.id === entry.entityId) as
          | Record<string, unknown>
          | undefined) || null
      : null;
    return checkRevertConflict(entry, currentLiveDoc);
  };

  const handleRevertAuditEntry = async (entry: AuditLogItem) => {
    if (!canEdit || !entry.beforeSnapshot) {
      throw new Error('ไม่มีข้อมูลเดิมสำหรับย้อนกลับรายการนี้');
    }
    const colKey = entry.collectionName as keyof WorkspaceState;
    const list = workspace[colKey];
    const currentBeforeRevert = Array.isArray(list)
      ? ((list as { id: string }[]).find((x) => x.id === entry.entityId) as
          | Record<string, unknown>
          | undefined) || null
      : null;

    const restoreData = entry.beforeSnapshot;

    if (isLocalAutostart) {
      setWorkspace((prev) => {
        const arr = (prev[colKey] as unknown as { id: string }[]) || [];
        const exists = arr.some((x) => x.id === entry.entityId);
        const restoredItem = { id: entry.entityId, ...restoreData };
        const nextArr = exists
          ? arr.map((x) => (x.id === entry.entityId ? restoredItem : x))
          : [...arr, restoredItem];
        return { ...prev, [colKey]: nextArr };
      });
    } else {
      await revertSubItem(wedding.id, entry.collectionName, entry.entityId, restoreData, entry.action === 'delete');
    }

    await recordAudit({
      category: entry.category,
      collectionName: entry.collectionName,
      entityId: entry.entityId,
      entityLabel: entry.entityLabel,
      action: 'revert',
      before: currentBeforeRevert,
      after: restoreData,
      revertedFromLogId: entry.id,
    });
  };

  const handleExecuteRestore = async (payload: WeddingBackupPayload, mode: RestoreMode) => {
    if (!isLocalAutostart && (!backupReady || !isOnline || hasPendingWrites)) {
      throw new Error('กรุณารอให้ข้อมูลซิงก์ครบทุกหมวดก่อนกู้คืน');
    }
    if (!isOwner) {
      return {
        succeeded: 0,
        failed: 1,
        errors: ['เฉพาะเจ้าของงานเท่านั้นที่สามารถกู้คืนข้อมูลได้'],
        rolledBack: false,
      };
    }

    if (isLocalAutostart) {
      const { nextState, restoredCount } = applyBackupToLocalState(workspace, payload, mode);
      setWorkspace(nextState);
      await recordAudit({
        category: 'backup-restore',
        collectionName: 'backup',
        entityId: wedding.id,
        entityLabel: `กู้คืนข้อมูล (${mode === 'merge' ? 'รวมข้อมูล' : 'แทนที่ทั้งหมด'})`,
        action: 'update',
        before: { mode: 'previous' },
        after: { mode, restoredCount, weddingTitle: payload.weddingTitle },
      });
      return { succeeded: restoredCount, failed: 0, errors: [], rolledBack: false };
    }

    const res = await restoreWorkspaceFromBackup(
      wedding.id,
      currentUserId,
      workspace,
      payload,
      mode
    );
    if (res.failed === 0) {
      await recordAudit({
        category: 'backup-restore',
        collectionName: 'backup',
        entityId: wedding.id,
        entityLabel: `กู้คืนข้อมูล (${mode === 'merge' ? 'รวมข้อมูล' : 'แทนที่ทั้งหมด'})`,
        action: 'update',
        before: { mode: 'previous' },
        after: { mode, restoredCount: res.succeeded, weddingTitle: payload.weddingTitle },
      });
    }
    return res;
  };

  const handleToggleWeddingDayMode = () => {
    setWeddingDayMode((prev) => {
      const next = !prev;
      if (next && !WEDDING_DAY_MODE_SECTIONS.includes(activeSection)) {
        setActiveSection('wedding-day');
      }
      return next;
    });
  };

  const handlePrintWeddingDayPack = () => {
    setPrintingWeddingPack(true);
    document.body.classList.add('printing-wedding-day-pack');
    const cleanup = () => {
      document.body.classList.remove('printing-wedding-day-pack');
      setPrintingWeddingPack(false);
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.setTimeout(() => {
      window.print();
      window.setTimeout(cleanup, 1200);
    }, 80);
  };

  const ceremonyLabelsForGuests = workspace.ceremonies
    .filter((c) => c.enabled !== false)
    .sort((a, b) => a.order - b.order)
    .map((c) => c.title);

  return (
    <>
    <WeddingDayPrintPack workspace={workspace} active={printingWeddingPack} />
    <AppShell
      wedding={wedding}
      memberships={memberships}
      activeSection={activeSection}
      role={currentRole}
      userDisplayName={currentUserDisplayName}
      fontScale={fontScale}
      weddingDayMode={weddingDayMode}
      isOnline={isOnline}
      hasPendingWrites={hasPendingWrites}
      lastSyncedAt={lastSyncedAt}
      onChangeFontScale={setFontScale}
      onToggleWeddingDayMode={handleToggleWeddingDayMode}
      onPrintWeddingDayPack={handlePrintWeddingDayPack}
      onSelectSection={(sec, opts) => {
        if (sec === 'post-wedding') setPostWeddingInitialTab('overview');
        if (sec === 'budget') {
          setBudgetInitialTab(opts?.openEnvelopesTab ? 'envelopes' : 'overview');
        }
        setActiveSection(sec);
      }}
      onSwitchWedding={(id) => {
        setActiveWeddingId(id);
        if (user) localStorage.setItem(`wanwiwah_last_${user.uid}`, id);
      }}
      onSignOut={() => {
        if (!isLocalAutostart) signOutUser();
      }}
    >
      {connectionOffline && (
        <div className="mb-4 no-print">
          <InlineAlert
            tone="warning"
            message="การเชื่อมต่อฐานข้อมูลอาจไม่เสถียร กรุณาตรวจสอบอินเทอร์เน็ตของคุณ"
          />
        </div>
      )}
      {workspaceError && (
        <div className="mb-4 no-print">
          <InlineAlert
            tone="error"
            message={workspaceError}
            onDismiss={() => setWorkspaceError(null)}
          />
        </div>
      )}

      {activeSection === 'dashboard' && (
        <DashboardView
          wedding={wedding}
          tasks={workspace.tasks}
          budgetItems={workspace.budgetItems}
          outboundEnvelopes={workspace.outboundEnvelopes}
          guests={workspace.guests}
          rsvps={workspace.rsvps}
          decisions={workspace.decisions}
          role={currentRole}
          canEdit={canEdit}
          onNavigate={setActiveSection}
          onDismissBackupReminder={() =>
            updateWeddingPartial({ backupReminderDismissedAt: new Date().toISOString() })
          }
          onToggleTaskDone={async (task) => {
            await mutateSub<TaskItem>('tasks', 'tasks', task.id, {
              title: task.title,
              phase: task.phase,
              dueDate: task.dueDate,
              assignee: task.assignee,
              status: task.status === 'done' ? 'todo' : 'done',
              priority: task.priority,
              notes: task.notes,
            });
          }}
        />
      )}

      {activeSection === 'checklist' && (
        <ChecklistView
          tasks={workspace.tasks}
          weddingDate={wedding.weddingDate}
          canEdit={canEdit}
          onSaveTask={(id, data) => mutateSub<TaskItem>('tasks', 'tasks', id, data)}
          onDeleteTask={(id) => removeSub<TaskItem>('tasks', 'tasks', id)}
        />
      )}

      {activeSection === 'ceremonies' && (
        <CeremoniesView
          ceremonies={workspace.ceremonies}
          venueName={wedding.venueName}
          canEdit={canEdit}
          onSaveCeremony={(id, data) => mutateSub<CeremonyItem>('ceremonies', 'ceremonies', id, data)}
          onDeleteCeremony={(id) => removeSub<CeremonyItem>('ceremonies', 'ceremonies', id)}
          onReorderCeremonies={async (orderedIds) => {
            for (let idx = 0; idx < orderedIds.length; idx += 1) {
              const c = workspace.ceremonies.find((x) => x.id === orderedIds[idx]);
              if (c && c.order !== idx) {
                await mutateSub<CeremonyItem>('ceremonies', 'ceremonies', c.id, {
                  type: c.type,
                  title: c.title,
                  enabled: c.enabled ?? true,
                  timeStart: c.timeStart,
                  timeEnd: c.timeEnd,
                  location: c.location,
                  gateEnvelopeCount: c.gateEnvelopeCount ?? 0,
                  steps: c.steps,
                  itemsToPrepare: c.itemsToPrepare,
                  participants: c.participants,
                  sinsodItems: c.sinsodItems,
                  elderGifts: c.elderGifts ?? [],
                  notes: c.notes,
                  order: idx,
                });
              }
            }
          }}
        />
      )}

      {activeSection === 'auspicious' && (
        <AuspiciousScheduleView
          wedding={wedding}
          auspiciousItems={workspace.auspiciousItems}
          ceremonies={workspace.ceremonies}
          scheduleItems={workspace.scheduleItems}
          canEdit={canEdit}
          onSaveAuspicious={(id, data) =>
            mutateSub<AuspiciousItem>('auspiciousItems', 'auspiciousItems', id, data)
          }
          onDeleteAuspicious={(id) =>
            removeSub<AuspiciousItem>('auspiciousItems', 'auspiciousItems', id)
          }
          onImportToSchedule={async (cues) => {
            for (const cue of cues) {
              await mutateSub<ScheduleItem>('scheduleItems', 'scheduleItems', null, cue);
            }
          }}
          onSyncDriftScheduleItem={async (sch, aus) => {
            const kindLabel = aus.kind === 'auspicious' ? 'ฤกษ์ดี' : 'ฤกษ์สะดวก';
            await mutateSub<ScheduleItem>('scheduleItems', 'scheduleItems', sch.id, {
              timeStart: aus.timeStart,
              timeEnd: aus.timeEnd || '',
              title: `${aus.ceremonyTitle} (${kindLabel})`.slice(0, 200),
              location: aus.location || sch.location,
              owner: sch.owner,
              notes: sch.notes,
              order: sch.order,
              sourceAuspiciousId: aus.id,
              importedTimeStart: aus.timeStart,
              importedTimeEnd: aus.timeEnd || '',
            });
          }}
        />
      )}

      {activeSection === 'budget' && (
        <BudgetView
          wedding={wedding}
          budgetItems={workspace.budgetItems}
          outboundEnvelopes={workspace.outboundEnvelopes}
          guests={workspace.guests}
          helpers={workspace.helpers}
          ceremonyOptions={ceremonyLabelsForGuests}
          canEdit={canEdit}
          initialTab={budgetInitialTab}
          onUpdateWeddingBudgetConfig={updateWeddingPartial}
          onSaveItem={async (id, data) => {
            await mutateSub<BudgetItem>('budgetItems', 'budgetItems', id, data);
          }}
          onDeleteItem={(id) => removeSub<BudgetItem>('budgetItems', 'budgetItems', id)}
          onSaveEnvelope={async (id, data) => {
            await mutateSub<OutboundEnvelopeItem>('outboundEnvelopes', 'outboundEnvelopes', id, data);
          }}
          onDeleteEnvelope={(id) =>
            removeSub<OutboundEnvelopeItem>('outboundEnvelopes', 'outboundEnvelopes', id)
          }
        />
      )}

      {activeSection === 'guests' && (
        <GuestsView
          weddingId={wedding.id}
          guests={workspace.guests}
          tables={workspace.tables}
          rsvps={workspace.rsvps}
          ceremonyOptions={ceremonyLabelsForGuests}
          canEdit={canEdit}
          onSaveGuest={(id, data) => mutateSub<GuestItem>('guests', 'guests', id, data)}
          onDeleteGuest={(id) => removeSub<GuestItem>('guests', 'guests', id)}
          onBatchAddGuests={async (rows) => {
            if (isLocalAutostart) {
              setWorkspace((prev) => ({
                ...prev,
                guests: [...prev.guests, ...rows.map((r) => ({ ...r, id: generateSecureId(10) }))],
              }));
              return;
            }
            await batchAddGuests(wedding.id, rows);
          }}
          onSaveTable={(id, data) => mutateSub<SeatingTable>('tables', 'tables', id, data)}
          onDeleteTable={(id) => removeSub<SeatingTable>('tables', 'tables', id)}
          onImportRsvp={async (rsvp) => {
            await mutateSub<GuestItem>('guests', 'guests', null, {
              name: rsvp.guestName,
              nickname: '',
              familyName: rsvp.familyName || '',
              group: 'RSVP ออนไลน์',
              side: 'รวม',
              tier: 'primary',
              phone: rsvp.phone,
              mailingAddress: '',
              companions: rsvp.companions,
              childrenCount: rsvp.childrenCount || 0,
              dietaryRestrictions: rsvp.dietaryRestrictions,
              invitationStatus: 'delivered',
              rsvpStatus: rsvp.attendance,
              attendingCeremonies: rsvp.attendingCeremonies || [],
              tableId: '',
              envelopeAmount: 0,
              giftDescription: '',
              thankYouSent: false,
              notes: [rsvp.familyMembersText ? `สมาชิก: ${rsvp.familyMembersText}` : '', rsvp.message]
                .filter(Boolean)
                .join(' · '),
            });
            if (isLocalAutostart) {
              setWorkspace((prev) => ({
                ...prev,
                rsvps: prev.rsvps.map((r) => (r.id === rsvp.id ? { ...r, importedToGuests: true } : r)),
              }));
            } else {
              await markRsvpImported(wedding.id, rsvp.id);
            }
          }}
          onDeleteRsvp={async (rsvpId) => {
            if (isLocalAutostart) {
              setWorkspace((prev) => ({
                ...prev,
                rsvps: prev.rsvps.filter((r) => r.id !== rsvpId),
              }));
              return;
            }
            await deletePublicRsvp(wedding.id, rsvpId);
          }}
          onAutoAssignSeating={async () => {
            const assignments = computeAutoSeatingAssignments(workspace.guests, workspace.tables);
            for (const a of assignments) {
              const g = workspace.guests.find((x) => x.id === a.guestId);
              if (!g) continue;
              await mutateSub<GuestItem>('guests', 'guests', g.id, {
                name: g.name,
                nickname: g.nickname,
                familyName: g.familyName || '',
                group: g.group,
                side: g.side,
                tier: g.tier || 'primary',
                phone: g.phone,
                mailingAddress: g.mailingAddress || '',
                companions: g.companions,
                childrenCount: g.childrenCount || 0,
                dietaryRestrictions: g.dietaryRestrictions,
                invitationStatus: g.invitationStatus,
                rsvpStatus: g.rsvpStatus,
                attendingCeremonies: g.attendingCeremonies || [],
                tableId: a.tableId,
                envelopeAmount: g.envelopeAmount,
                giftDescription: g.giftDescription,
                thankYouSent: g.thankYouSent,
                notes: g.notes,
              });
            }
            return assignments.length;
          }}
          onMergeDuplicateGroup={async (group) => {
            if (group.length < 2) return;
            const [primary, ...rest] = group;
            const mergedCompanions = Math.max(primary.companions, ...rest.map((r) => r.companions));
            const mergedChildren = Math.max(primary.childrenCount || 0, ...rest.map((r) => r.childrenCount || 0));
            const mergedEnvelope = group.reduce((s, r) => s + (r.envelopeAmount || 0), 0);
            const mergedNotes = Array.from(new Set(group.map((r) => r.notes.trim()).filter(Boolean))).join(' / ');
            await mutateSub<GuestItem>('guests', 'guests', primary.id, {
              name: primary.name,
              nickname: primary.nickname || rest.find((r) => r.nickname)?.nickname || '',
              familyName: primary.familyName || rest.find((r) => r.familyName)?.familyName || '',
              group: primary.group,
              side: primary.side,
              tier: primary.tier || 'primary',
              phone: primary.phone || rest.find((r) => r.phone)?.phone || '',
              mailingAddress: primary.mailingAddress || rest.find((r) => r.mailingAddress)?.mailingAddress || '',
              companions: mergedCompanions,
              childrenCount: mergedChildren,
              dietaryRestrictions:
                primary.dietaryRestrictions || rest.find((r) => r.dietaryRestrictions)?.dietaryRestrictions || '',
              invitationStatus: primary.invitationStatus,
              rsvpStatus:
                group.some((r) => r.rsvpStatus === 'attending')
                  ? 'attending'
                  : primary.rsvpStatus,
              attendingCeremonies: Array.from(
                new Set(group.flatMap((r) => r.attendingCeremonies || []))
              ).slice(0, 12),
              tableId: primary.tableId || rest.find((r) => r.tableId)?.tableId || '',
              envelopeAmount: mergedEnvelope,
              giftDescription: primary.giftDescription || rest.find((r) => r.giftDescription)?.giftDescription || '',
              thankYouSent: group.some((r) => r.thankYouSent),
              notes: mergedNotes.slice(0, 1000),
            });
            for (const dup of rest) {
              await removeSub<GuestItem>('guests', 'guests', dup.id);
            }
          }}
        />
      )}

      {activeSection === 'invitation' && (
        <InvitationEditorView
          wedding={wedding}
          invitation={workspace.invitation}
          guestbook={workspace.guestbook}
          canEdit={canEdit}
          onOpenPublicPreview={() => setPreviewingPublic(true)}
          onSaveInvitation={async (data) => {
            if (isLocalAutostart) {
              setWorkspace((prev) => ({
                ...prev,
                invitation: { weddingId: wedding.id, ...data },
              }));
              return;
            }
            await savePublicInvitation(wedding.id, data);
          }}
          onDeleteGuestbookWish={async (wishId) => {
            if (isLocalAutostart) {
              setWorkspace((prev) => ({
                ...prev,
                guestbook: prev.guestbook.filter((w) => w.id !== wishId),
              }));
              return;
            }
            await deleteGuestbookWish(wedding.id, wishId);
          }}
        />
      )}

      {activeSection === 'venue-compare' && (
        <VenueComparisonView
          wedding={wedding}
          venues={workspace.venueComparisons}
          guests={workspace.guests}
          budgetItems={workspace.budgetItems}
          canEdit={canEdit}
          onSaveVenue={(id, data) =>
            mutateSub<VenueComparisonItem>('venueComparisons', 'venueComparisons', id, data)
          }
          onDeleteVenue={(id) =>
            removeSub<VenueComparisonItem>('venueComparisons', 'venueComparisons', id)
          }
          onSyncToBudget={async (venue, existingBudgetId, amount, modeLabel) => {
            let syncedId: string;
            const title = venue.packageName
              ? `สถานที่จัดงาน: ${venue.name} (${venue.packageName})`.slice(0, 200)
              : `สถานที่จัดงาน: ${venue.name}`.slice(0, 200);
            if (existingBudgetId) {
              const existing = workspace.budgetItems.find((b) => b.id === existingBudgetId);
              syncedId = await mutateSubReturningId<BudgetItem>(
                'budgetItems',
                'budgetItems',
                existingBudgetId,
                {
                  category: existing?.category || 'สถานที่',
                  title: existing?.title || title,
                  estimatedAmount: existing?.estimatedAmount || amount,
                  actualAmount: amount,
                  paidAmount: existing?.paidAmount || 0,
                  payer: existing?.payer || 'กองกลาง',
                  payerType: existing?.payerType || 'joint',
                  payerDetail: existing?.payerDetail || '',
                  splitParty1Pct: existing?.splitParty1Pct ?? null,
                  dueDate: existing?.dueDate || '',
                  vendorName: venue.name.slice(0, 160),
                  notes: `อัปเดตจากตารางเปรียบเทียบสถานที่ (${modeLabel})`.slice(0, 1000),
                  installments: existing?.installments || [],
                }
              );
            } else {
              syncedId = await mutateSubReturningId<BudgetItem>('budgetItems', 'budgetItems', null, {
                category: 'สถานที่',
                title,
                estimatedAmount: amount,
                actualAmount: amount,
                paidAmount: 0,
                payer: 'กองกลาง',
                payerType: 'joint',
                payerDetail: '',
                splitParty1Pct: null,
                dueDate: '',
                vendorName: venue.name.slice(0, 160),
                notes: `ส่งจากตารางเปรียบเทียบสถานที่ (${modeLabel})`.slice(0, 1000),
                installments: [],
              });
            }
            const { id: _vid, createdAt: _c, updatedAt: _u, ...venueFields } = venue;
            await mutateSub<VenueComparisonItem>('venueComparisons', 'venueComparisons', venue.id, {
              ...venueFields,
              budgetSyncedId: syncedId,
            });
          }}
          onSelectAsWeddingVenue={async (venue) => {
            await updateWeddingPartial({
              venueName: venue.name.slice(0, 200),
              ...(venue.location ? { venueAddress: venue.location.slice(0, 400) } : {}),
            });
            const { id: _vid, createdAt: _c, updatedAt: _u, ...venueFields } = venue;
            await mutateSub<VenueComparisonItem>('venueComparisons', 'venueComparisons', venue.id, {
              ...venueFields,
              status: 'selected',
            });
          }}
        />
      )}

      {activeSection === 'vendors' && (
        <VendorsView
          vendors={workspace.vendors}
          canEdit={canEdit}
          onSaveVendor={(id, data) => mutateSub<VendorItem>('vendors', 'vendors', id, data)}
          onDeleteVendor={(id) => removeSub<VendorItem>('vendors', 'vendors', id)}
        />
      )}

      {activeSection === 'wedding-day' && (
        <WeddingDayView
          scheduleItems={workspace.scheduleItems}
          dayOps={workspace.dayOps}
          auspiciousItems={workspace.auspiciousItems}
          canEdit={canEdit}
          onSaveSchedule={(id, data) =>
            mutateSub<ScheduleItem>('scheduleItems', 'scheduleItems', id, data)
          }
          onDeleteSchedule={(id) => removeSub<ScheduleItem>('scheduleItems', 'scheduleItems', id)}
          onSyncAuspiciousDrift={async (sch, aus) => {
            const kindLabel = aus.kind === 'auspicious' ? 'ฤกษ์ดี' : 'ฤกษ์สะดวก';
            await mutateSub<ScheduleItem>('scheduleItems', 'scheduleItems', sch.id, {
              timeStart: aus.timeStart,
              timeEnd: aus.timeEnd || '',
              title: `${aus.ceremonyTitle} (${kindLabel})`.slice(0, 200),
              location: aus.location || sch.location,
              owner: sch.owner,
              notes: sch.notes,
              order: sch.order,
              sourceAuspiciousId: aus.id,
              importedTimeStart: aus.timeStart,
              importedTimeEnd: aus.timeEnd || '',
            });
          }}
          onSaveDayOp={(id, data) => mutateSub<DayOpItem>('dayOps', 'dayOps', id, data)}
          onDeleteDayOp={(id) => removeSub<DayOpItem>('dayOps', 'dayOps', id)}
        />
      )}

      {activeSection === 'helpers' && (
        <HelpersView
          wedding={wedding}
          helpers={workspace.helpers}
          ceremonies={workspace.ceremonies}
          canEdit={canEdit}
          onSaveHelper={async (id, data) => {
            await mutateSub<HelperItem>('helpers', 'helpers', id, data);
          }}
          onDeleteHelper={(id) => removeSub<HelperItem>('helpers', 'helpers', id)}
        />
      )}

      {activeSection === 'travel-lodging' && (
        <TravelLodgingView
          wedding={wedding}
          guests={workspace.guests}
          helpers={workspace.helpers}
          travelGroups={workspace.travelGroups}
          shuttles={workspace.shuttles}
          budgetItems={workspace.budgetItems}
          canEdit={canEdit}
          onSaveGroup={async (id, data) => {
            await mutateSub<TravelGroupItem>('travelGroups', 'travelGroups', id, data);
          }}
          onDeleteGroup={(id) => removeSub<TravelGroupItem>('travelGroups', 'travelGroups', id)}
          onSaveShuttle={async (id, data) => {
            await mutateSub<ShuttleItem>('shuttles', 'shuttles', id, data);
          }}
          onDeleteShuttle={(id) => removeSub<ShuttleItem>('shuttles', 'shuttles', id)}
          onSyncCandidatesToBudget={async (candidates) => {
            for (const c of candidates) {
              if (c.alreadySynced) continue;
              const newBudgetId = await mutateSubReturningId<BudgetItem>('budgetItems', 'budgetItems', null, {
                category: c.category,
                title: c.title,
                estimatedAmount: c.amount,
                actualAmount: c.amount,
                paidAmount: 0,
                payer: 'กองกลาง',
                payerType: 'joint',
                payerDetail: '',
                splitParty1Pct: null,
                dueDate: '',
                vendorName: '',
                notes: c.notes,
                installments: [],
              });
              if (c.sourceType === 'lodging') {
                const g = workspace.travelGroups.find((x) => x.id === c.sourceId);
                if (g) {
                  await mutateSub<TravelGroupItem>('travelGroups', 'travelGroups', g.id, {
                    groupName: g.groupName,
                    linkedGuestIds: g.linkedGuestIds,
                    adultsCount: g.adultsCount,
                    childrenCount: g.childrenCount,
                    needsLodging: g.needsLodging,
                    hotelName: g.hotelName,
                    roomDetail: g.roomDetail,
                    checkInDate: g.checkInDate,
                    checkOutDate: g.checkOutDate,
                    lodgingCost: g.lodgingCost,
                    lodgingPayer: g.lodgingPayer,
                    travelMethod: g.travelMethod,
                    arrivalDate: g.arrivalDate,
                    arrivalTime: g.arrivalTime,
                    arrivalLocation: g.arrivalLocation,
                    needsShuttle: g.needsShuttle,
                    vehiclePlateParking: g.vehiclePlateParking,
                    caretakerHelperId: g.caretakerHelperId,
                    caretakerName: g.caretakerName,
                    specialNeeds: g.specialNeeds,
                    notes: g.notes,
                    budgetSyncedLodgingId: newBudgetId,
                  });
                }
              } else {
                const s = workspace.shuttles.find((x) => x.id === c.sourceId);
                if (s) {
                  await mutateSub<ShuttleItem>('shuttles', 'shuttles', s.id, {
                    date: s.date,
                    time: s.time,
                    origin: s.origin,
                    destination: s.destination,
                    seatCapacity: s.seatCapacity,
                    driverOrCompany: s.driverOrCompany,
                    driverPhone: s.driverPhone,
                    assignedGroupIds: s.assignedGroupIds,
                    cost: s.cost,
                    payer: s.payer,
                    notes: s.notes,
                    budgetSyncedId: newBudgetId,
                  });
                }
              }
            }
          }}
        />
      )}

      {activeSection === 'shot-list' && (
        <ShotListView
          wedding={wedding}
          photoShots={workspace.photoShots}
          guests={workspace.guests}
          helpers={workspace.helpers}
          ceremonyOptions={ceremonyLabelsForGuests}
          canEdit={canEdit}
          onSaveShot={async (id, data) => {
            await mutateSub<PhotoShotItem>('photoShots', 'photoShots', id, data);
          }}
          onDeleteShot={(id) => removeSub<PhotoShotItem>('photoShots', 'photoShots', id)}
          onReorderShots={async (orderedIds) => {
            for (let idx = 0; idx < orderedIds.length; idx += 1) {
              const s = workspace.photoShots.find((x) => x.id === orderedIds[idx]);
              if (s && s.order !== idx) {
                await mutateSub<PhotoShotItem>('photoShots', 'photoShots', s.id, {
                  kind: s.kind,
                  phase: s.phase,
                  title: s.title,
                  ceremonyOrTime: s.ceremonyOrTime,
                  people: s.people,
                  location: s.location,
                  priority: s.priority,
                  callerName: s.callerName,
                  photographerNotes: s.photographerNotes,
                  status: s.status,
                  order: idx,
                });
              }
            }
          }}
          onSaveCautionNotes={(photoCautionNotes) => updateWeddingPartial({ photoCautionNotes })}
        />
      )}

      {activeSection === 'morning-prep' && (
        <MorningPrepView
          wedding={wedding}
          morningPrepItems={workspace.morningPrepItems}
          auspiciousItems={workspace.auspiciousItems}
          canEdit={canEdit}
          onUpdateMorningConfig={updateWeddingPartial}
          onSaveItem={async (id, data) => {
            await mutateSub<MorningPrepItem>('morningPrepItems', 'morningPrepItems', id, data);
          }}
          onDeleteItem={(id) => removeSub<MorningPrepItem>('morningPrepItems', 'morningPrepItems', id)}
          onBatchAddItems={async (items) => {
            for (const item of items) {
              await mutateSub<MorningPrepItem>('morningPrepItems', 'morningPrepItems', null, item);
            }
          }}
          onReorderActivities={async (_party, orderedIds) => {
            for (let idx = 0; idx < orderedIds.length; idx += 1) {
              const m = workspace.morningPrepItems.find((x) => x.id === orderedIds[idx]);
              if (m && m.order !== idx) {
                await mutateSub<MorningPrepItem>('morningPrepItems', 'morningPrepItems', m.id, {
                  kind: m.kind,
                  party: m.party,
                  title: m.title,
                  durationMinutes: m.durationMinutes,
                  bufferMinutes: m.bufferMinutes,
                  owner: m.owner,
                  location: m.location,
                  itemsNeeded: m.itemsNeeded,
                  notes: m.notes,
                  checked: m.checked,
                  order: idx,
                });
              }
            }
          }}
        />
      )}

      {activeSection === 'registration' && (
        <RegistrationView
          wedding={wedding}
          registrationItems={workspace.postItems.filter((p) => p.kind === 'registration')}
          canEdit={canEdit}
          onChangeNationality={(nat) => updateWeddingPartial({ spouseNationality: nat })}
          onSaveItem={async (id, data) => {
            await mutateSub<PostWeddingItem>('postItems', 'postItems', id, data);
          }}
          onDeleteItem={(id) => removeSub<PostWeddingItem>('postItems', 'postItems', id)}
          onNavigateToPostDocs={() => {
            setPostWeddingInitialTab('docs');
            setActiveSection('post-wedding');
          }}
        />
      )}

      {activeSection === 'post-wedding' && (
        <PostWeddingView
          wedding={wedding}
          postItems={workspace.postItems}
          postDocItems={workspace.postDocItems}
          tasks={workspace.tasks}
          budgetItems={workspace.budgetItems}
          outboundEnvelopes={workspace.outboundEnvelopes}
          guests={workspace.guests}
          tables={workspace.tables}
          scheduleItems={workspace.scheduleItems}
          initialTab={postWeddingInitialTab}
          canEdit={canEdit}
          onSavePostItem={async (id, data) => {
            await mutateSub<PostWeddingItem>('postItems', 'postItems', id, data);
          }}
          onDeletePostItem={(id) => removeSub<PostWeddingItem>('postItems', 'postItems', id)}
          onSavePostDoc={async (id, data) => {
            await mutateSub<PostDocItem>('postDocItems', 'postDocItems', id, data);
          }}
          onDeletePostDoc={(id) => removeSub<PostDocItem>('postDocItems', 'postDocItems', id)}
          onBatchAddPostDocs={async (items) => {
            for (const item of items) {
              await mutateSub<PostDocItem>('postDocItems', 'postDocItems', null, item);
            }
          }}
          onUpdateHiddenPostDocCategories={(hiddenPostDocCategories) =>
            updateWeddingPartial({ hiddenPostDocCategories })
          }
          onNavigateToRegistration={() => setActiveSection('registration')}
        />
      )}

      {activeSection === 'decisions' && (
        <DecisionsView
          decisions={workspace.decisions}
          helpers={workspace.helpers}
          canEdit={canEdit}
          actorName={currentUserDisplayName}
          onSaveDecision={(id, data) => mutateSub<DecisionItem>('decisions', 'decisions', id, data)}
          onDeleteDecision={(id) => removeSub<DecisionItem>('decisions', 'decisions', id)}
          onResolve={async ({ decision, task, budget }) => {
            const { id, ...fields } = decision;
            if (isLocalAutostart) {
              await mutateSub<DecisionItem>('decisions', 'decisions', id, fields);
              if (task) await mutateSub<TaskItem>('tasks', 'tasks', null, task);
              if (budget) await mutateSub<BudgetItem>('budgetItems', 'budgetItems', null, budget);
              return;
            }
            const budgetId = await saveResolution(wedding.id, { decision, task, budget });
            await recordAudit({
              category: 'decisions', collectionName: 'decisions', entityId: id,
              entityLabel: decision.title, action: 'update',
              before: { ...workspace.decisions.find(d => d.id === id) }, after: fields,
            });
            if (budget) await recordAudit({
              category: 'budget', collectionName: 'budgetItems', entityId: budgetId,
              entityLabel: budget.title, action: 'create', after: { ...budget },
            });
          }}
        />
      )}

      {activeSection === 'emergency-kit' && (
        <EmergencyKitView
          items={workspace.emergencyKitItems}
          helpers={workspace.helpers}
          canEdit={canEdit}
          onSaveItem={(id, data) =>
            mutateSub<EmergencyKitItem>('emergencyKitItems', 'emergencyKitItems', id, data)
          }
          onDeleteItem={(id) => removeSub<EmergencyKitItem>('emergencyKitItems', 'emergencyKitItems', id)}
          onLoadTemplate={async (templateItems) => {
            for (const item of templateItems) {
              await mutateSubReturningId<EmergencyKitItem>(
                'emergencyKitItems',
                'emergencyKitItems',
                null,
                item,
                { skipAudit: true }
              );
            }
            await recordAudit({
              category: 'emergency-kit',
              collectionName: 'emergencyKitItems',
              entityId: 'template-batch',
              entityLabel: `โหลดชุดฉุกเฉินมาตรฐาน (${templateItems.length} รายการ)`,
              action: 'create',
              after: { count: templateItems.length },
            });
          }}
        />
      )}

      {activeSection === 'gifts-cards' && (
        <GiftsCardsView
          items={workspace.giftTrackers}
          guests={workspace.guests}
          budgetItems={workspace.budgetItems}
          canEdit={canEdit}
          onSaveItem={(id, data) =>
            mutateSub<GiftTrackerItem>('giftTrackers', 'giftTrackers', id, data)
          }
          onDeleteItem={(id) => removeSub<GiftTrackerItem>('giftTrackers', 'giftTrackers', id)}
          onUpdateGuestInvitationStatus={async (guest, nextStatus) => {
            await mutateSub<GuestItem>('guests', 'guests', guest.id, {
              name: guest.name,
              nickname: guest.nickname,
              familyName: guest.familyName || '',
              group: guest.group,
              side: guest.side,
              tier: guest.tier || 'primary',
              phone: guest.phone,
              mailingAddress: guest.mailingAddress || '',
              companions: guest.companions,
              childrenCount: guest.childrenCount || 0,
              dietaryRestrictions: guest.dietaryRestrictions,
              invitationStatus: nextStatus,
              rsvpStatus: guest.rsvpStatus,
              attendingCeremonies: guest.attendingCeremonies || [],
              tableId: guest.tableId,
              envelopeAmount: guest.envelopeAmount,
              giftDescription: guest.giftDescription,
              thankYouSent: guest.thankYouSent,
              notes: guest.notes,
            });
          }}
          onSyncToBudget={async (item, existingBudgetId, totalCost) => {
            const targetCategory: BudgetItem['category'] =
              item.kind === 'invitation_card' ? 'การ์ด' : 'ของชำร่วย';
            let syncedId: string;
            if (existingBudgetId) {
              const existing = workspace.budgetItems.find((b) => b.id === existingBudgetId);
              syncedId = await mutateSubReturningId<BudgetItem>(
                'budgetItems',
                'budgetItems',
                existingBudgetId,
                {
                  category: existing?.category || targetCategory,
                  title: existing?.title || item.name,
                  estimatedAmount: existing?.estimatedAmount || totalCost,
                  actualAmount: totalCost,
                  paidAmount: existing?.paidAmount || 0,
                  payer: existing?.payer || 'กองกลาง',
                  payerType: existing?.payerType || 'joint',
                  payerDetail: existing?.payerDetail || '',
                  splitParty1Pct: existing?.splitParty1Pct ?? null,
                  dueDate: existing?.dueDate || item.expectedReceiveDate || '',
                  vendorName: existing?.vendorName || item.vendorName || '',
                  notes: existing?.notes || `อัปเดตจากการ์ด/ของชำร่วย (${item.orderedQty} ชิ้น)`,
                  installments: existing?.installments || [],
                }
              );
            } else {
              syncedId = await mutateSubReturningId<BudgetItem>('budgetItems', 'budgetItems', null, {
                category: targetCategory,
                title: item.name,
                estimatedAmount: totalCost,
                actualAmount: totalCost,
                paidAmount: 0,
                payer: 'กองกลาง',
                payerType: 'joint',
                payerDetail: '',
                splitParty1Pct: null,
                dueDate: item.expectedReceiveDate || '',
                vendorName: item.vendorName || '',
                notes: `ส่งจากการ์ด/ของชำร่วย (${item.orderedQty} ชิ้น × ${item.unitPrice} บาท)`,
                installments: [],
              });
            }
            await mutateSub<GiftTrackerItem>('giftTrackers', 'giftTrackers', item.id, {
              kind: item.kind,
              name: item.name,
              vendorName: item.vendorName,
              orderDate: item.orderDate,
              expectedReceiveDate: item.expectedReceiveDate,
              orderedQty: item.orderedQty,
              unitPrice: item.unitPrice,
              receivedQty: item.receivedQty,
              distributedQty: item.distributedQty,
              countBasis: item.countBasis,
              budgetSyncedId: syncedId,
              notes: item.notes,
            });
          }}
        />
      )}

      {activeSection === 'audit-log' && (
        <AuditLogView
          role={currentRole}
          logs={auditLogs}
          loading={auditLoading}
          loadingMore={auditLoadingMore}
          hasMore={auditHasMore}
          onRefresh={() => loadAuditLogs(true)}
          onLoadMore={() => loadAuditLogs(false)}
          onCheckRevertConflict={handleCheckRevertConflict}
          onRevertEntry={handleRevertAuditEntry}
        />
      )}

      {activeSection === 'backup' && (
        <BackupView
          ready={isLocalAutostart || (backupReady && isOnline && !hasPendingWrites)}
          workspace={workspace}
          role={currentRole}
          onMarkBackupDone={async (isoTimestamp) => {
            await updateWeddingPartial({ lastBackupAt: isoTimestamp });
          }}
          onExecuteRestore={handleExecuteRestore}
        />
      )}

      {activeSection === 'team' && (
        <TeamView
          members={workspace.members}
          currentUserId={currentUserId}
          isOwner={isOwner}
          activeInvites={activeInvites.filter(inv => inv.weddingId === wedding.id && inv.ownerId === currentUserId)}
          onCreateInvite={async (role, label) => {
            const cleanLabel = label || (role === 'editor' ? 'ผู้ช่วยแก้ไขงาน' : 'ผู้ดูข้อมูล');
            if (isLocalAutostart) {
              const code = generateSecureId(12);
              setActiveInvites((prev) => [
                {
                  id: code,
                  weddingId: wedding.id,
                  ownerId: currentUserId,
                  coupleNames: wedding.coupleNames,
                  role,
                  label: cleanLabel,
                  active: true,
                },
                ...prev,
              ]);
              await recordAudit({
                category: 'members',
                collectionName: 'inviteCodes',
                entityId: code,
                entityLabel: `สร้างรหัสเชิญ: ${cleanLabel}`,
                action: 'create',
                after: { role, label: cleanLabel },
              });
              return;
            }
            const created = await createInviteCode(
              wedding.id,
              currentUserId,
              wedding.coupleNames,
              role,
              label
            );
            if (currentSession.current !== session) return;
            setActiveInvites((prev) => [created, ...prev]);
            await recordAudit({
              category: 'members',
              collectionName: 'inviteCodes',
              entityId: created.id,
              entityLabel: `สร้างรหัสเชิญ: ${created.label}`,
              action: 'create',
              after: { role: created.role, label: created.label },
            });
          }}
          onRevokeInvite={async (code) => {
            const target = activeInvites.find((i) => i.id === code);
            if (!isLocalAutostart) await revokeInviteCode(code);
            setActiveInvites((prev) => prev.filter((i) => i.id !== code));
            await recordAudit({
              category: 'members',
              collectionName: 'inviteCodes',
              entityId: code,
              entityLabel: `ยกเลิกรหัสเชิญ: ${target?.label || code}`,
              action: 'delete',
              before: target ? { role: target.role, label: target.label } : null,
            });
          }}
          onUpdateRole={async (uid, role) => {
            const existingMember = workspace.members.find((m) => m.userId === uid);
            if (isLocalAutostart) {
              setWorkspace((prev) => ({
                ...prev,
                members: prev.members.map((m) => (m.userId === uid ? { ...m, role } : m)),
              }));
            } else {
              await updateMemberRole(wedding.id, uid, role);
            }
            await recordAudit({
              category: 'members',
              collectionName: 'members',
              entityId: uid,
              entityLabel: existingMember?.displayName || uid,
              action: 'update',
              before: existingMember ? { role: existingMember.role } : null,
              after: { role },
            });
          }}
          onRemoveMember={async (uid) => {
            const existingMember = workspace.members.find((m) => m.userId === uid);
            if (isLocalAutostart) {
              setWorkspace((prev) => ({
                ...prev,
                members: prev.members.filter((m) => m.userId !== uid),
              }));
            } else {
              await removeMember(wedding.id, uid);
            }
            await recordAudit({
              category: 'members',
              collectionName: 'members',
              entityId: uid,
              entityLabel: existingMember?.displayName || uid,
              action: 'delete',
              before: existingMember ? { role: existingMember.role, email: existingMember.email } : null,
            });
          }}
        />
      )}

      {activeSection === 'settings' && (
        <WeddingSettingsView
          wedding={wedding}
          canEdit={canEdit}
          onOpenNewWedding={() => setShowOnboarding(true)}
          onSaveSettings={async (updates) => {
            if (isLocalAutostart) {
              setWorkspace((prev) =>
                prev.wedding ? { ...prev, wedding: { ...prev.wedding, ...updates } } : prev
              );
              return;
            }
            await updateWeddingSettings(wedding.id, currentUserId, updates);
          }}
        />
      )}
    </AppShell>
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WeddingPlannerApp />
    </ErrorBoundary>
  );
}
