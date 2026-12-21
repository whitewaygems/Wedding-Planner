import {
  collection,
  deleteDoc,
  doc,
  DocumentData,
  getDoc,
  runTransaction,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  QueryDocumentSnapshot,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  AuditLogItem,
  AuspiciousItem,
  BudgetItem,
  CeremonyItem,
  DayOpItem,
  DecisionItem,
  EmergencyKitItem,
  FIELD_LIMITS,
  GiftTrackerItem,
  GuestbookWishDoc,
  GuestItem,
  HelperItem,
  InviteCodeDoc,
  MemberRole,
  MorningPrepItem,
  OutboundEnvelopeItem,
  PhotoShotItem,
  PostDocItem,
  PostWeddingItem,
  PublicInvitationDoc,
  PublicRsvpDoc,
  ScheduleItem,
  SeatingTable,
  ShuttleItem,
  SpouseNationality,
  TaskItem,
  TravelGroupItem,
  UserMembership,
  VendorItem,
  VenueComparisonItem,
  WeddingDoc,
  WeddingMember,
} from '../types/wedding';
import {
  BACKUP_COLLECTION_META,
  assertSafeRestore,
  BackupCollectionKey,
  RestoreMode,
  WeddingBackupPayload,
} from '../utils/backupRestore';
import {
  generateInitialBudgetItems,
  generateInitialCeremonies,
  generateInitialChecklist,
  generateInitialDayOps,
  generateInitialPostWeddingItems,
  generateInitialPublicSchedule,
  generateInitialSchedule,
  THAI_CEREMONY_TEMPLATES,
} from '../data/thaiTemplates';
import { generateSecureId, sanitizeUrl } from '../utils/thaiFormat';

export interface CreateWeddingInput {
  coupleNames: string;
  weddingDate: string;
  weddingDateTBD: boolean;
  venueName: string;
  venueAddress: string;
  totalBudget: number;
  estimatedGuests: number;
  spouseNationality: SpouseNationality;
  selectedCeremonies: string[];
}

export async function createWeddingWorkspace(
  user: { uid: string; email: string; displayName: string },
  input: CreateWeddingInput
): Promise<string> {
  const weddingId = generateSecureId(18);
  const weddingPath = `weddings/${weddingId}`;

  const coupleNames = input.coupleNames.trim().slice(0, FIELD_LIMITS.coupleNames);
  const weddingDate = input.weddingDateTBD ? '' : input.weddingDate.trim().slice(0, 32);
  const venueName = input.venueName.trim().slice(0, FIELD_LIMITS.venueName);
  const venueAddress = input.venueAddress.trim().slice(0, FIELD_LIMITS.venueAddress);
  const totalBudget = Math.max(0, Math.round(Number(input.totalBudget) || 0));
  const estimatedGuests = Math.max(0, Math.round(Number(input.estimatedGuests) || 0));
  const selectedCeremonies = input.selectedCeremonies.slice(0, 18);

  const ceremonyLabels = THAI_CEREMONY_TEMPLATES.filter((c) => selectedCeremonies.includes(c.id))
    .map((c) => c.label)
    .slice(0, FIELD_LIMITS.maxRsvpOptions);

  try {
    const batch1 = writeBatch(db);
    const now = serverTimestamp();

    batch1.set(doc(db, 'weddings', weddingId), {
      coupleNames,
      weddingDate,
      weddingDateTBD: Boolean(input.weddingDateTBD),
      venueName,
      venueAddress,
      totalBudget,
      estimatedGuests,
      spouseNationality: input.spouseNationality,
      selectedCeremonies,
      ownerId: user.uid,
      createdAt: now,
      updatedAt: now,
    });

    batch1.set(doc(db, 'weddings', weddingId, 'members', user.uid), {
      userId: user.uid,
      email: (user.email || '').slice(0, 200),
      displayName: (user.displayName || 'คู่บ่าวสาว').slice(0, 120),
      role: 'owner' as MemberRole,
      addedBy: user.uid,
      createdAt: now,
      updatedAt: now,
    });

    batch1.set(doc(db, 'users', user.uid, 'memberships', weddingId), {
      weddingId,
      role: 'owner' as MemberRole,
      coupleNames,
      weddingDate,
      joinedAt: now,
    });

    batch1.set(doc(db, 'publicInvitations', weddingId), {
      weddingId,
      theme: 'rose-cream',
      coupleNames,
      coupleNamesEn: '',
      saveTheDateHeadline: 'Save the Date · ขอเรียนเชิญร่วมงานมงคลสมรส',
      saveTheDateHeadlineEn: 'Save the Date · Wedding Invitation',
      weddingDate,
      weddingDateTBD: Boolean(input.weddingDateTBD),
      venueName,
      venueNameEn: '',
      venueAddress,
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
      schedule: generateInitialPublicSchedule(selectedCeremonies),
      rsvpCeremonyOptions: ceremonyLabels.length > 0 ? ceremonyLabels : ['พิธีเช้า', 'งานฉลองมงคลสมรส'],
      rsvpCustomQuestions: [],
      rsvpDeadline: '',
      rsvpEnabled: true,
      guestbookEnabled: true,
      giftQrEnabled: false,
      giftQrImageUrl: '',
      giftAccountNote: '',
      published: false,
      updatedAt: now,
    });

    await batch1.commit();

    const batch2 = writeBatch(db);
    for (const task of generateInitialChecklist(selectedCeremonies, weddingDate)) {
      batch2.set(doc(db, 'weddings', weddingId, 'tasks', generateSecureId(14)), {
        ...task,
        createdAt: now,
        updatedAt: now,
      });
    }

    for (const cer of generateInitialCeremonies(selectedCeremonies, venueName)) {
      batch2.set(doc(db, 'weddings', weddingId, 'ceremonies', generateSecureId(14)), {
        ...cer,
        createdAt: now,
        updatedAt: now,
      });
    }

    for (const b of generateInitialBudgetItems()) {
      batch2.set(doc(db, 'weddings', weddingId, 'budgetItems', generateSecureId(14)), {
        ...b,
        createdAt: now,
        updatedAt: now,
      });
    }

    for (const s of generateInitialSchedule(selectedCeremonies, venueName)) {
      batch2.set(doc(db, 'weddings', weddingId, 'scheduleItems', generateSecureId(14)), {
        ...s,
        createdAt: now,
        updatedAt: now,
      });
    }

    for (const op of generateInitialDayOps()) {
      batch2.set(doc(db, 'weddings', weddingId, 'dayOps', generateSecureId(14)), {
        ...op,
        createdAt: now,
        updatedAt: now,
      });
    }

    for (const p of generateInitialPostWeddingItems(input.spouseNationality)) {
      batch2.set(doc(db, 'weddings', weddingId, 'postItems', generateSecureId(14)), {
        ...p,
        createdAt: now,
        updatedAt: now,
      });
    }

    await batch2.commit();
    return weddingId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, weddingPath);
  }
}

export async function loadUserMemberships(userId: string): Promise<UserMembership[]> {
  const path = `users/${userId}/memberships`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(25)));
    return snap.docs.map((d) => d.data() as UserMembership);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createInviteCode(
  weddingId: string,
  ownerId: string,
  coupleNames: string,
  role: 'editor' | 'viewer',
  label: string
): Promise<InviteCodeDoc> {
  const code = generateSecureId(12);
  const path = `inviteCodes/${code}`;
  const payload = {
    weddingId,
    ownerId,
    coupleNames: coupleNames.slice(0, FIELD_LIMITS.coupleNames),
    role,
    label: label.trim().slice(0, 100) || (role === 'editor' ? 'ผู้ช่วยแก้ไขงาน' : 'ผู้ดูข้อมูล'),
    active: true,
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'inviteCodes', code), payload);
    return { id: code, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function revokeInviteCode(code: string): Promise<void> {
  const path = `inviteCodes/${code}`;
  try {
    await deleteDoc(doc(db, 'inviteCodes', code));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function joinWeddingByCode(
  user: { uid: string; email: string; displayName: string },
  rawCode: string
): Promise<{ weddingId: string; coupleNames: string; role: MemberRole }> {
  const code = rawCode.trim();
  if (!/^[a-zA-Z0-9_-]{6,64}$/.test(code)) {
    throw new Error('รหัสคำเชิญไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง');
  }
  const invitePath = `inviteCodes/${code}`;
  let inviteSnap;
  try {
    inviteSnap = await getDoc(doc(db, 'inviteCodes', code));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, invitePath);
  }
  if (!inviteSnap.exists()) {
    throw new Error('ไม่พบรหัสคำเชิญนี้ หรือรหัสถูกยกเลิกแล้ว');
  }
  const invite = inviteSnap.data() as Omit<InviteCodeDoc, 'id'>;
  if (!invite.active) {
    throw new Error('รหัสคำเชิญนี้ถูกปิดใช้งานแล้ว');
  }

  // Removing a member leaves their private membership index in place.
  // Preserve its immutable joinedAt when the owner invites them back.
  const indexRef = doc(db, 'users', user.uid, 'memberships', invite.weddingId);
  const previous = await getDocFromServer(indexRef).catch(error =>
    handleFirestoreError(error, OperationType.GET, 'users/self/memberships'));
  const batch = writeBatch(db);
  const now = serverTimestamp();

  batch.set(doc(db, 'weddings', invite.weddingId, 'members', user.uid), {
    userId: user.uid,
    email: (user.email || '').slice(0, 200),
    displayName: (user.displayName || 'ผู้ช่วยงาน').slice(0, 120),
    role: invite.role,
    inviteCode: code,
    addedBy: invite.ownerId,
    createdAt: now,
    updatedAt: now,
  });

  batch.set(indexRef, {
    weddingId: invite.weddingId,
    role: invite.role,
    coupleNames: invite.coupleNames,
    weddingDate: previous.data()?.weddingDate ?? '',
    joinedAt: previous.data()?.joinedAt ?? now,
  });

  try {
    await batch.commit();
    return { weddingId: invite.weddingId, coupleNames: invite.coupleNames, role: invite.role };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `weddings/${invite.weddingId}/members/${user.uid}`);
  }
}

export async function updateWeddingSettings(
  weddingId: string,
  userId: string,
  updates: Partial<
    Pick<
      WeddingDoc,
      | 'coupleNames'
      | 'party1Name'
      | 'party2Name'
      | 'defaultSplitParty1Pct'
      | 'categorySplitOverrides'
      | 'cateringCalc'
      | 'weddingDate'
      | 'weddingDateTBD'
      | 'venueName'
      | 'venueAddress'
      | 'totalBudget'
      | 'estimatedGuests'
      | 'spouseNationality'
      | 'selectedCeremonies'
      | 'photoCautionNotes'
      | 'morningTargetTime'
      | 'morningSourceAuspiciousId'
      | 'morningVendorReadyTime'
      | 'hiddenPostDocCategories'
      | 'lastBackupAt'
      | 'backupReminderDismissedAt'
    >
  >
): Promise<void> {
  const path = `weddings/${weddingId}`;
  try {
    await updateDoc(doc(db, 'weddings', weddingId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
    if (updates.coupleNames !== undefined || updates.weddingDate !== undefined) {
      const memRef = doc(db, 'users', userId, 'memberships', weddingId);
      const memUpdates: Record<string, unknown> = {};
      if (updates.coupleNames !== undefined) memUpdates.coupleNames = updates.coupleNames;
      if (updates.weddingDate !== undefined) memUpdates.weddingDate = updates.weddingDate;
      await updateDoc(memRef, memUpdates).catch(() => {});
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateMemberRole(
  weddingId: string,
  memberUserId: string,
  role: MemberRole
): Promise<void> {
  const path = `weddings/${weddingId}/members/${memberUserId}`;
  try {
    await updateDoc(doc(db, 'weddings', weddingId, 'members', memberUserId), {
      role,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeMember(weddingId: string, memberUserId: string): Promise<void> {
  const path = `weddings/${weddingId}/members/${memberUserId}`;
  try {
    await deleteDoc(doc(db, 'weddings', weddingId, 'members', memberUserId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveSubItem<T extends Record<string, unknown>>(
  weddingId: string,
  subcollection: string,
  itemId: string | null,
  data: T
): Promise<string> {
  const id = itemId || generateSecureId(14);
  const path = `weddings/${weddingId}/${subcollection}/${id}`;
  try {
    if (itemId) {
      await updateDoc(doc(db, 'weddings', weddingId, subcollection, id), {
        ...data,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'weddings', weddingId, subcollection, id), {
        ...data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, itemId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteSubItem(
  weddingId: string,
  subcollection: string,
  itemId: string
): Promise<void> {
  const path = `weddings/${weddingId}/${subcollection}/${itemId}`;
  try {
    await deleteDoc(doc(db, 'weddings', weddingId, subcollection, itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function revertSubItem(
  weddingId: string, subcollection: string, itemId: string,
  data: Record<string, unknown>, deleted: boolean
): Promise<void> {
  const ref = doc(db, 'weddings', weddingId, subcollection, itemId);
  try {
    await runTransaction(db, async tx => {
      const live = await tx.get(ref);
      if (live.exists() === deleted) {
        throw new Error('รายการถูกเปลี่ยนแปลงแล้ว กรุณาโหลดใหม่');
      }
      const now = serverTimestamp();
      if (deleted) tx.set(ref, { ...data, createdAt: now, updatedAt: now });
      else tx.update(ref, { ...data, updatedAt: now });
    });
  } catch (error) {
    if (error instanceof Error && !('code' in error)) throw error;
    handleFirestoreError(error, OperationType.WRITE, ref.path);
  }
}

export type Resolution = {
  decision: DecisionItem;
  task?: Omit<TaskItem, 'id' | 'createdAt' | 'updatedAt'>;
  budget?: Omit<BudgetItem, 'id' | 'createdAt' | 'updatedAt'>;
};

export async function saveResolution(weddingId: string, { decision, task, budget }: Resolution) {
  const { id, createdAt: _created, updatedAt: _updated, ...fields } = decision;
  const ref = doc(db, 'weddings', weddingId, 'decisions', id);
  const taskRef = doc(collection(db, 'weddings', weddingId, 'tasks'));
  const budgetRef = doc(collection(db, 'weddings', weddingId, 'budgetItems'));
  try {
    await runTransaction(db, async tx => {
      const live = (await tx.get(ref)).data();
      if (!live) throw new Error('ไม่พบเรื่องรอตัดสินใจ กรุณาโหลดใหม่');
      const tags = new Set<string>((live.followUpCreatedRef || '').split(',').filter(Boolean));
      if (live.status === 'decided' || (task && tags.has('checklist')) || (budget && tags.has('budget'))) {
        throw new Error('บันทึกข้อสรุปหรือรายการติดตามนี้แล้ว กรุณาปิดหน้าต่างและตรวจข้อมูลล่าสุด');
      }
      const now = serverTimestamp();
      if (task) {
        tags.add('checklist');
        tx.set(taskRef, { ...task, createdAt: now, updatedAt: now });
      }
      if (budget) {
        tags.add('budget');
        tx.set(budgetRef, { ...budget, createdAt: now, updatedAt: now });
      }
      tx.update(ref, {
        status: 'decided', resolutionSummary: fields.resolutionSummary, decidedDate: fields.decidedDate,
        decidedBy: fields.decidedBy, followUpCreatedRef: [...tags].join(','), updatedAt: now,
      });
    });
    return budgetRef.id;
  } catch (error) {
    if (error instanceof Error && !('code' in error)) throw error;
    handleFirestoreError(error, OperationType.WRITE, ref.path);
  }
}

export async function appendAuditLog(
  weddingId: string,
  draft: Omit<AuditLogItem, 'id' | 'createdAt'>
): Promise<string> {
  const id = generateSecureId(18);
  const path = `weddings/${weddingId}/auditLogs/${id}`;
  try {
    await setDoc(doc(db, 'weddings', weddingId, 'auditLogs', id), {
      ...draft,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    // Log silently without breaking the user's primary save action
    console.warn('บันทึกประวัติไม่สำเร็จ');
    return '';
  }
}

export interface AuditLogsPageResult {
  items: AuditLogItem[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export async function fetchAuditLogsPage(
  weddingId: string,
  pageSize = 25,
  cursorDoc: QueryDocumentSnapshot<DocumentData> | null = null
): Promise<AuditLogsPageResult> {
  const path = `weddings/${weddingId}/auditLogs`;
  try {
    const colRef = collection(db, 'weddings', weddingId, 'auditLogs');
    const q = cursorDoc
      ? query(colRef, orderBy('createdAtMs', 'desc'), startAfter(cursorDoc), limit(pageSize))
      : query(colRef, orderBy('createdAtMs', 'desc'), limit(pageSize));
    const snap = await getDocs(q);
    const items = snap.docs.map(
      (d) => ({ id: d.id, ...(d.data() as Omit<AuditLogItem, 'id'>) }) as AuditLogItem
    );
    return {
      items,
      lastDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null,
      hasMore: snap.docs.length === pageSize,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface RestoreExecutionResult {
  succeeded: number;
  failed: number;
  errors: string[];
  rolledBack: boolean;
}

interface PendingRestoreOp {
  type: 'set' | 'delete';
  subcollection: BackupCollectionKey;
  id: string;
  data?: Record<string, unknown>;
}

export async function restoreWorkspaceFromBackup(
  weddingId: string,
  userId: string,
  currentState: WorkspaceState,
  payload: WeddingBackupPayload,
  mode: RestoreMode
): Promise<RestoreExecutionResult> {
  assertSafeRestore(payload, mode);
  const ops: PendingRestoreOp[] = [];
  const originals = new Map<string, Record<string, unknown>>();
  for (const { key } of BACKUP_COLLECTION_META) {
    for (const row of currentState[key]) originals.set(key + '/' + row.id, { ...row });
  }
  const errors: string[] = [];

  for (const meta of BACKUP_COLLECTION_META) {
    const key = meta.key;
    const incomingList = (payload.collections[key] || []) as unknown as ({ id: string } & Record<string, unknown>)[];
    const incomingIds = new Set(incomingList.map((i) => i.id));

    if (mode === 'replace') {
      const existingList = (currentState[key] || []) as { id: string }[];
      for (const existing of existingList) {
        if (!incomingIds.has(existing.id)) {
          ops.push({ type: 'delete', subcollection: key, id: existing.id });
        }
      }
    }

    for (const item of incomingList) {
      const { id, ...rest } = item;
      ops.push({ type: 'set', subcollection: key, id, data: rest });
    }
  }

  // Track committed batches so we can roll back if a later batch fails midway
  const committedOps: PendingRestoreOp[] = [];
  let succeeded = 0;
  let failed = 0;
  const CHUNK_SIZE = 150;

  try {
    // Step 1: Update wedding settings first
    await updateWeddingSettings(weddingId, userId, {
      ...payload.wedding,
    });

    // Step 2: Update public invitation if present
    if (payload.publicInvitation) {
      await savePublicInvitation(weddingId, payload.publicInvitation);
    }

    // Step 3: Apply collection operations in batches
    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const chunk = ops.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      const now = serverTimestamp();

      for (const op of chunk) {
        const ref = doc(db, 'weddings', weddingId, op.subcollection, op.id);
        if (op.type === 'delete') {
          batch.delete(ref);
        } else {
          const original = originals.get(op.subcollection + '/' + op.id);
          batch.set(ref, {
            ...(op.data || {}),
            createdAt: original ? original.createdAt : now,
            updatedAt: now,
          });
        }
      }

      await batch.commit();
      committedOps.push(...chunk);
      succeeded += chunk.length;
    }

    return { succeeded, failed: 0, errors: [], rolledBack: false };
  } catch (error) {
    const msg = error instanceof Error && !('code' in error) ? error.message : 'ไม่สามารถเขียนข้อมูลได้ กรุณาตรวจสิทธิ์และรูปแบบไฟล์';
    errors.push(`เกิดข้อผิดพลาดระหว่างบันทึกข้อมูลกู้คืน: ${msg}`);
    failed = Math.max(1, ops.length - committedOps.length);

    // Roll back previously committed operations using currentState snapshot
    let rolledBack = false;
    try {
      if (currentState.wedding) {
        const {
          id: _id,
          ownerId: _ownerId,
          createdAt: _c,
          updatedAt: _u,
          ...origWedding
        } = currentState.wedding;
        await updateWeddingSettings(weddingId, userId, origWedding);
      }
      if (currentState.invitation) {
        const { weddingId: _wid, updatedAt: _iu, ...origInv } = currentState.invitation;
        await savePublicInvitation(weddingId, origInv);
      }
      for (let i = 0; i < committedOps.length; i += CHUNK_SIZE) {
        const chunk = committedOps.slice(i, i + CHUNK_SIZE);
        const rbBatch = writeBatch(db);
        const now = serverTimestamp();
        for (const op of chunk) {
          const ref = doc(db, 'weddings', weddingId, op.subcollection, op.id);
          const origDoc = originals.get(op.subcollection + '/' + op.id);
          if (origDoc) {
            const { id: _oid, createdAt, updatedAt: _ou, ...origData } = origDoc;
            // A deleted document is created anew; an overwritten document retains its timestamp.
            rbBatch.set(ref, { ...origData, createdAt: op.type === 'delete' ? now : createdAt, updatedAt: now });
          } else {
            rbBatch.delete(ref);
          }
        }
        await rbBatch.commit();
      }
      rolledBack = true;
    } catch (rbErr) {
      errors.push(
        'ไม่สามารถย้อนกลับได้ครบทุกหมวด กรุณาตรวจไฟล์สำรองที่ดาวน์โหลดก่อนกู้คืน'
      );
    }

    return { succeeded: rolledBack ? 0 : succeeded, failed, errors, rolledBack };
  }
}

export async function batchAddGuests(
  weddingId: string,
  guests: Omit<GuestItem, 'id' | 'createdAt' | 'updatedAt'>[]
): Promise<void> {
  const path = `weddings/${weddingId}/guests`;
  try {
    const chunkSize = 200;
    for (let i = 0; i < guests.length; i += chunkSize) {
      const batch = writeBatch(db);
      const now = serverTimestamp();
      for (const g of guests.slice(i, i + chunkSize)) {
        batch.set(doc(db, 'weddings', weddingId, 'guests', generateSecureId(14)), {
          ...g,
          createdAt: now,
          updatedAt: now,
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// Public Invitation & Unauthenticated RSVP + Guestbook API
export async function savePublicInvitation(
  weddingId: string,
  data: Omit<PublicInvitationDoc, 'weddingId' | 'updatedAt'>
): Promise<void> {
  const path = `publicInvitations/${weddingId}`;
  const safePayload = {
    weddingId,
    theme: data.theme,
    coupleNames: data.coupleNames.trim().slice(0, FIELD_LIMITS.coupleNames),
    coupleNamesEn: data.coupleNamesEn.trim().slice(0, FIELD_LIMITS.coupleNames),
    saveTheDateHeadline: data.saveTheDateHeadline.trim().slice(0, 160),
    saveTheDateHeadlineEn: data.saveTheDateHeadlineEn.trim().slice(0, 160),
    weddingDate: data.weddingDateTBD ? '' : data.weddingDate.trim().slice(0, 32),
    weddingDateTBD: Boolean(data.weddingDateTBD),
    venueName: data.venueName.trim().slice(0, FIELD_LIMITS.venueName),
    venueNameEn: data.venueNameEn.trim().slice(0, FIELD_LIMITS.venueName),
    venueAddress: data.venueAddress.trim().slice(0, FIELD_LIMITS.venueAddress),
    mapUrl: sanitizeUrl(data.mapUrl),
    travelInfoTh: data.travelInfoTh.trim().slice(0, 1500),
    travelInfoEn: data.travelInfoEn.trim().slice(0, 1500),
    storyTh: data.storyTh.trim().slice(0, 2000),
    storyEn: data.storyEn.trim().slice(0, 2000),
    welcomeMessage: data.welcomeMessage.trim().slice(0, FIELD_LIMITS.notes),
    welcomeMessageEn: data.welcomeMessageEn.trim().slice(0, FIELD_LIMITS.notes),
    dressCodeTitle: data.dressCodeTitle.trim().slice(0, FIELD_LIMITS.shortText),
    dressCodeNote: data.dressCodeNote.trim().slice(0, 400),
    dressCodeNoteEn: data.dressCodeNoteEn.trim().slice(0, 400),
    dressCodeColors: data.dressCodeColors.slice(0, FIELD_LIMITS.maxColors),
    coverImageUrl: sanitizeUrl(data.coverImageUrl),
    galleryUrls: data.galleryUrls.map(sanitizeUrl).filter(Boolean).slice(0, FIELD_LIMITS.maxGallery),
    schedule: data.schedule.slice(0, FIELD_LIMITS.maxSchedule),
    rsvpCeremonyOptions: data.rsvpCeremonyOptions
      .map((s) => s.trim().slice(0, 80))
      .filter(Boolean)
      .slice(0, FIELD_LIMITS.maxRsvpOptions),
    rsvpCustomQuestions: data.rsvpCustomQuestions
      .map((s) => s.trim().slice(0, 160))
      .filter(Boolean)
      .slice(0, 6),
    rsvpDeadline: data.rsvpDeadline.trim().slice(0, 32),
    rsvpEnabled: Boolean(data.rsvpEnabled),
    guestbookEnabled: Boolean(data.guestbookEnabled),
    giftQrEnabled: Boolean(data.giftQrEnabled),
    giftQrImageUrl: sanitizeUrl(data.giftQrImageUrl),
    giftAccountNote: data.giftAccountNote.trim().slice(0, 300),
    published: Boolean(data.published),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'publicInvitations', weddingId), safePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchPublicInvitation(weddingId: string): Promise<PublicInvitationDoc | null> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(weddingId)) return null;
  const path = `publicInvitations/${weddingId}`;
  try {
    const snap = await getDoc(doc(db, 'publicInvitations', weddingId));
    if (!snap.exists()) return null;
    return snap.data() as PublicInvitationDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchPublicGuestbook(weddingId: string): Promise<GuestbookWishDoc[]> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(weddingId)) return [];
  const path = `publicInvitations/${weddingId}/guestbook`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GuestbookWishDoc, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function postPublicGuestbookWish(
  weddingId: string,
  authorName: string,
  message: string
): Promise<GuestbookWishDoc> {
  const wishId = generateSecureId(18);
  const path = `publicInvitations/${weddingId}/guestbook/${wishId}`;
  const cleanAuthor = authorName.trim().slice(0, 120);
  const cleanMessage = message.trim().slice(0, 600);
  try {
    await setDoc(doc(db, 'publicInvitations', weddingId, 'guestbook', wishId), {
      weddingId,
      authorName: cleanAuthor,
      message: cleanMessage,
      createdAt: serverTimestamp(),
    });
    return { id: wishId, weddingId, authorName: cleanAuthor, message: cleanMessage };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteGuestbookWish(weddingId: string, wishId: string): Promise<void> {
  const path = `publicInvitations/${weddingId}/guestbook/${wishId}`;
  try {
    await deleteDoc(doc(db, 'publicInvitations', weddingId, 'guestbook', wishId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface SubmitRsvpInput {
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
}

export async function submitPublicRsvp(
  weddingId: string,
  input: SubmitRsvpInput
): Promise<{ rsvpId: string; editToken: string }> {
  const rsvpId = generateSecureId(22);
  const editToken = generateSecureId(32);
  const path = `publicInvitations/${weddingId}/rsvps/${rsvpId}`;
  try {
    await setDoc(doc(db, 'publicInvitations', weddingId, 'rsvps', rsvpId), {
      weddingId,
      editToken,
      lastEditProof: '',
      familyKey: input.familyKey.trim().slice(0, 80),
      familyName: input.familyName.trim().slice(0, 120),
      guestName: input.guestName.trim().slice(0, 160),
      familyMembersText: input.familyMembersText.trim().slice(0, 400),
      phone: input.phone.trim().slice(0, 40),
      attendance: input.attendance,
      companions: Math.max(0, Math.min(20, Math.floor(Number(input.companions) || 0))),
      childrenCount: Math.max(0, Math.min(15, Math.floor(Number(input.childrenCount) || 0))),
      attendingCeremonies: input.attendingCeremonies.slice(0, FIELD_LIMITS.maxRsvpOptions),
      dietaryRestrictions: input.dietaryRestrictions.trim().slice(0, 300),
      customAnswers: input.customAnswers.map((a) => a.trim().slice(0, 240)).slice(0, 6),
      message: input.message.trim().slice(0, 600),
      importedToGuests: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { rsvpId, editToken };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePublicRsvp(
  weddingId: string,
  rsvpId: string,
  currentEditToken: string,
  input: SubmitRsvpInput
): Promise<{ editToken: string }> {
  const nextEditToken = generateSecureId(32);
  const path = `publicInvitations/${weddingId}/rsvps/${rsvpId}`;
  try {
    await updateDoc(doc(db, 'publicInvitations', weddingId, 'rsvps', rsvpId), {
      editToken: nextEditToken,
      lastEditProof: currentEditToken,
      familyName: input.familyName.trim().slice(0, 120),
      guestName: input.guestName.trim().slice(0, 160),
      familyMembersText: input.familyMembersText.trim().slice(0, 400),
      phone: input.phone.trim().slice(0, 40),
      attendance: input.attendance,
      companions: Math.max(0, Math.min(20, Math.floor(Number(input.companions) || 0))),
      childrenCount: Math.max(0, Math.min(15, Math.floor(Number(input.childrenCount) || 0))),
      attendingCeremonies: input.attendingCeremonies.slice(0, FIELD_LIMITS.maxRsvpOptions),
      dietaryRestrictions: input.dietaryRestrictions.trim().slice(0, 300),
      customAnswers: input.customAnswers.map((a) => a.trim().slice(0, 240)).slice(0, 6),
      message: input.message.trim().slice(0, 600),
      updatedAt: serverTimestamp(),
    });
    return { editToken: nextEditToken };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markRsvpImported(weddingId: string, rsvpId: string): Promise<void> {
  const path = `publicInvitations/${weddingId}/rsvps/${rsvpId}`;
  try {
    await updateDoc(doc(db, 'publicInvitations', weddingId, 'rsvps', rsvpId), {
      importedToGuests: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePublicRsvp(weddingId: string, rsvpId: string): Promise<void> {
  const path = `publicInvitations/${weddingId}/rsvps/${rsvpId}`;
  try {
    await deleteDoc(doc(db, 'publicInvitations', weddingId, 'rsvps', rsvpId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface SnapshotSyncMeta {
  fromCache: boolean;
  hasPendingWrites: boolean;
}

export function subscribeWeddingDoc(
  weddingId: string,
  onData: (wedding: WeddingDoc | null) => void,
  onError: (err: unknown) => void,
  onMeta?: (meta: SnapshotSyncMeta) => void
) {
  const path = `weddings/${weddingId}`;
  return onSnapshot(
    doc(db, 'weddings', weddingId),
    { includeMetadataChanges: true },
    (snap) => {
      onMeta?.({
        fromCache: snap.metadata.fromCache,
        hasPendingWrites: snap.metadata.hasPendingWrites,
      });
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData({ id: snap.id, ...(snap.data() as Omit<WeddingDoc, 'id'>) });
    },
    (err) => {
      onError(err);
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

export function subscribeSubcollection<T extends { id: string }>(
  path: string,
  maxDocs: number | null,
  onData: (items: T[]) => void,
  onError: (err: unknown) => void,
  onMeta?: (meta: SnapshotSyncMeta) => void
) {
  return onSnapshot(
    maxDocs === null ? collection(db, path) : query(collection(db, path), limit(maxDocs)),
    { includeMetadataChanges: true },
    (snap) => {
      onMeta?.({
        fromCache: snap.metadata.fromCache,
        hasPendingWrites: snap.metadata.hasPendingWrites,
      });
      onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) }) as T));
    },
    (err) => {
      onError(err);
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

export function subscribePublicInvitation(
  weddingId: string,
  onData: (inv: PublicInvitationDoc | null) => void,
  onError: (err: unknown) => void,
  onMeta?: (meta: SnapshotSyncMeta) => void
) {
  const path = `publicInvitations/${weddingId}`;
  return onSnapshot(
    doc(db, 'publicInvitations', weddingId),
    { includeMetadataChanges: true },
    (snap) => {
      onMeta?.(snap.metadata);
      onData(snap.exists() ? (snap.data() as PublicInvitationDoc) : null);
    },
    (err) => {
      onError(err);
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

export type WorkspaceState = {
  wedding: WeddingDoc | null;
  members: WeddingMember[];
  tasks: TaskItem[];
  ceremonies: CeremonyItem[];
  auspiciousItems: AuspiciousItem[];
  budgetItems: BudgetItem[];
  outboundEnvelopes: OutboundEnvelopeItem[];
  guests: GuestItem[];
  tables: SeatingTable[];
  helpers: HelperItem[];
  travelGroups: TravelGroupItem[];
  shuttles: ShuttleItem[];
  photoShots: PhotoShotItem[];
  morningPrepItems: MorningPrepItem[];
  postDocItems: PostDocItem[];
  vendors: VendorItem[];
  scheduleItems: ScheduleItem[];
  dayOps: DayOpItem[];
  postItems: PostWeddingItem[];
  decisions: DecisionItem[];
  emergencyKitItems: EmergencyKitItem[];
  giftTrackers: GiftTrackerItem[];
  venueComparisons: VenueComparisonItem[];
  invitation: PublicInvitationDoc | null;
  rsvps: PublicRsvpDoc[];
  guestbook: GuestbookWishDoc[];
};
