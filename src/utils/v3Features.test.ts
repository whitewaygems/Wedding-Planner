import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyBackupToLocalState,
  BACKUP_COLLECTION_META,
  BACKUP_FORMAT,
  BACKUP_SCHEMA_VERSION,
  BackupSourceState,
  buildBackupFilename,
  buildCategoryCsvMap,
  computeBackupDiffSummary,
  createBackupPayload,
  isBackupOverdue,
  validateBackupPayload,
} from './backupRestore.ts';
import {
  buildAuditLogDraft,
  checkRevertConflict,
  computeFieldChanges,
  filterAuditLogs,
  isAuditLogRevertable,
} from './auditLog.ts';
import {
  buildFollowUpBudgetFromDecision,
  buildFollowUpTaskFromDecision,
  computeEstimatedNeededQty,
  computeGiftTrackerMetrics,
  EMERGENCY_KIT_DEFAULT_CATEGORIES,
  EMERGENCY_KIT_TEMPLATE_ITEMS,
  findDuplicateGiftBudgetItem,
  FONT_SCALE_OPTIONS,
  summarizeDecisions,
  summarizeEmergencyKit,
  WEDDING_DAY_MODE_SECTIONS,
} from './weddingUpgradesV3.ts';
import {
  AuditLogItem,
  BudgetItem,
  DecisionItem,
  EmergencyKitItem,
  GiftTrackerItem,
  GuestItem,
} from '../types/wedding.ts';

function makeBaseState(): BackupSourceState {
  return {
    wedding: {
      id: 'w-1',
      coupleNames: 'กานต์ & มิ้นต์',
      weddingDate: '2027-02-14',
      weddingDateTBD: false,
      venueName: 'เรือนไทยริมน้ำ',
      venueAddress: 'กรุงเทพฯ',
      totalBudget: 350000,
      estimatedGuests: 120,
      spouseNationality: 'thai-thai',
      selectedCeremonies: ['khan-maak', 'reception'],
      ownerId: 'secret-owner-uid',
    },
    invitation: null,
    tasks: [
      {
        id: 'task-1',
        title: 'จองสถานที่',
        phase: '3-6',
        dueDate: '2026-09-01',
        assignee: 'เจ้าบ่าว',
        status: 'todo',
        priority: 'high',
        notes: '',
      },
    ],
    ceremonies: [],
    auspiciousItems: [],
    budgetItems: [
      {
        id: 'b-1',
        category: 'สถานที่',
        title: 'มัดจำสถานที่',
        estimatedAmount: 100000,
        actualAmount: 95000,
        paidAmount: 30000,
        payer: 'กองกลาง',
        dueDate: '2026-10-01',
        vendorName: 'เรือนไทย',
        notes: '',
        installments: [],
      },
    ],
    outboundEnvelopes: [],
    guests: [
      {
        id: 'g-1',
        name: 'คุณสมชาย ใจดี',
        nickname: 'ชาย',
        familyName: 'ครอบครัวใจดี',
        group: 'ญาติ',
        side: 'เจ้าบ่าว',
        tier: 'primary',
        phone: '0812345678',
        mailingAddress: '',
        companions: 2,
        childrenCount: 1,
        dietaryRestrictions: '',
        invitationStatus: 'sent',
        rsvpStatus: 'attending',
        attendingCeremonies: [],
        tableId: '',
        envelopeAmount: 2000,
        giftDescription: '',
        thankYouSent: false,
        notes: '',
      },
    ],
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
  };
}

test('Feature 1: Backup strips secrets, validates corrupted files, and supports merge vs replace restore', () => {
  const original = makeBaseState();
  // Inject forbidden fields to verify stripping
  (original.guests[0] as unknown as Record<string, unknown>).token = 'secret-token-xyz';
  (original.guests[0] as unknown as Record<string, unknown>).password = 'p@ssword';

  const now = new Date('2026-12-15T10:30:00.000Z');
  const payload = createBackupPayload(original, now);

  assert.equal(payload.format, BACKUP_FORMAT);
  assert.equal(payload.schemaVersion, BACKUP_SCHEMA_VERSION);
  assert.equal(payload.counts.guests, 1);
  assert.equal(payload.counts.budgetItems, 1);
  assert.equal('ownerId' in (payload.wedding as unknown as Record<string, unknown>), false);
  assert.equal('token' in (payload.collections.guests[0] as unknown as Record<string, unknown>), false);
  assert.equal('password' in (payload.collections.guests[0] as unknown as Record<string, unknown>), false);

  const filename = buildBackupFilename('กานต์ & มิ้นต์', 'json', now);
  assert.ok(filename.startsWith('backup-'));
  assert.ok(filename.endsWith('.json'));

  // Validate good JSON round-trip
  const validRes = validateBackupPayload(JSON.stringify(payload));
  assert.equal(validRes.ok, true);

  // Reject corrupted / invalid JSON / wrong schema / invalid ID
  assert.equal(validateBackupPayload('').ok, false);
  assert.equal(validateBackupPayload('{not valid json').ok, false);
  assert.equal(validateBackupPayload(JSON.stringify({ format: 'wrong', schemaVersion: 1 })).ok, false);
  assert.equal(
    validateBackupPayload(JSON.stringify({ ...payload, schemaVersion: 99 })).ok,
    false
  );
  const badIdPayload = {
    ...payload,
    collections: { ...payload.collections, guests: [{ id: 'bad id with spaces!', name: 'x' }] },
  };
  assert.equal(validateBackupPayload(JSON.stringify(badIdPayload)).ok, false);

  // Simulate editing data after backup: edit b-1 and add new b-2
  const edited = makeBaseState();
  edited.budgetItems[0].actualAmount = 120000;
  edited.budgetItems.push({
    ...edited.budgetItems[0],
    id: 'b-2',
    title: 'รายการใหม่หลังสำรอง',
    actualAmount: 15000,
  });

  const diff = computeBackupDiffSummary(edited, payload);
  const budgetDiff = diff.find((r) => r.key === 'budgetItems');
  assert.equal(budgetDiff?.fileCount, 1);
  assert.equal(budgetDiff?.currentCount, 2);

  // Merge restore: restores b-1 back to 95000 AND keeps b-2 (no deletion!)
  const merged = applyBackupToLocalState(edited, payload, 'merge');
  assert.equal(merged.nextState.budgetItems.length, 2);
  assert.equal(merged.nextState.budgetItems.find((b) => b.id === 'b-1')?.actualAmount, 95000);
  assert.equal(merged.nextState.budgetItems.find((b) => b.id === 'b-2')?.title, 'รายการใหม่หลังสำรอง');

  // Replace restore: removes b-2 and matches backup exactly
  const replaced = applyBackupToLocalState(edited, payload, 'replace');
  assert.equal(replaced.nextState.budgetItems.length, 1);
  assert.equal(replaced.nextState.budgetItems[0].actualAmount, 95000);

  // Overdue check & 7-day dismiss
  assert.equal(isBackupOverdue(undefined, undefined, now).overdue, true);
  assert.equal(isBackupOverdue('2026-12-10T00:00:00.000Z', undefined, now).overdue, false);
  assert.equal(isBackupOverdue('2026-12-01T00:00:00.000Z', undefined, now).overdue, true);
  assert.equal(
    isBackupOverdue('2026-12-01T00:00:00.000Z', '2026-12-14T00:00:00.000Z', now).overdue,
    false
  );

  // CSV map covers all 20 collections with UTF-8 BOM
  const csvMap = buildCategoryCsvMap(original);
  assert.equal(csvMap.length, BACKUP_COLLECTION_META.length);
  assert.ok(csvMap.every((c) => c.csv.startsWith('\uFEFF')));
});

test('Feature 2: Audit log diff, no-op skip, PII scrubbing, normal revert & conflict detection', () => {
  const before = {
    title: 'มัดจำสถานที่',
    actualAmount: 95000,
    paidAmount: 30000,
    idCardNumber: '1100100100100',
    passportNumber: 'AA123456',
  };
  const after = {
    title: 'มัดจำสถานที่',
    actualAmount: 105000,
    paidAmount: 50000,
    idCardNumber: '1100100100100',
    passportNumber: 'BB999999',
  };

  const changes = computeFieldChanges(before, after);
  assert.equal(changes.length, 2);
  assert.ok(changes.every((c) => c.field !== 'idCardNumber' && c.field !== 'passportNumber'));

  // No-op update must return null so Firestore quota isn't wasted
  const noOpDraft = buildAuditLogDraft({
    actor: { uid: 'u1', name: 'Owner', email: 'o@example.com' },
    category: 'budget',
    collectionName: 'budgetItems',
    entityId: 'b-1',
    entityLabel: 'มัดจำสถานที่',
    action: 'update',
    before,
    after: { ...before },
  });
  assert.equal(noOpDraft, null);

  const draft = buildAuditLogDraft({
    actor: { uid: 'u1', name: 'Owner', email: 'o@example.com' },
    category: 'budget',
    collectionName: 'budgetItems',
    entityId: 'b-1',
    entityLabel: 'มัดจำสถานที่',
    action: 'update',
    before,
    after,
    nowMs: 1700000000000,
  });
  assert.ok(draft);

  const entry: AuditLogItem = { id: 'log-1', ...draft! };
  assert.equal(isAuditLogRevertable(entry), true);

  // Normal revert: live doc matches afterSnapshot -> no conflict
  const normalCheck = checkRevertConflict(entry, {
    id: 'b-1',
    title: 'มัดจำสถานที่',
    actualAmount: 105000,
    paidAmount: 50000,
  });
  assert.equal(normalCheck.hasConflict, false);

  // Conflict revert: live doc was edited further to 130000 -> conflict detected!
  const conflictCheck = checkRevertConflict(entry, {
    id: 'b-1',
    title: 'มัดจำสถานที่',
    actualAmount: 130000,
    paidAmount: 50000,
  });
  assert.equal(conflictCheck.hasConflict, true);
  assert.equal(conflictCheck.conflictingFields.length, 1);
  assert.equal(conflictCheck.conflictingFields[0].field, 'actualAmount');
  assert.equal(conflictCheck.conflictingFields[0].currentValue, '130000');
  assert.equal(conflictCheck.conflictingFields[0].restoreValue, '95000');

  // Filter audit logs newest-first
  const older: AuditLogItem = { ...entry, id: 'log-0', category: 'vendors', createdAtMs: 1600000000000 };
  const filtered = filterAuditLogs([older, entry], {
    category: 'budget',
    actorQuery: 'owner',
    fromDate: '',
    toDate: '',
    search: 'สถานที่',
  });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'log-1');
});

test('Feature 3, 4, 5, 6: Decisions, Emergency Kit, Wedding Day Mode, and Cards/Favors logic', () => {
  // Feature 3: Decisions
  const now = new Date('2026-12-15T00:00:00');
  const decisions: DecisionItem[] = [
    {
      id: 'd1',
      title: 'เลือกโต๊ะจีนหรือค็อกเทล',
      description: '',
      category: 'อาหาร',
      waitingOn: 'คุณแม่',
      owner: 'คู่บ่าวสาว',
      dueDate: '2026-12-10', // overdue
      priority: 'high',
      impacts: ['งบ'],
      options: [{ id: 'o1', name: 'โต๊ะจีน', pros: 'ผู้ใหญ่ชอบ', cons: 'แพงกว่า', estimatedCost: 80000, link: '' }],
      status: 'waiting',
      resolutionSummary: 'เลือกโต๊ะจีน 15 โต๊ะ',
      decidedDate: '2026-12-15',
      decidedBy: 'คู่บ่าวสาวและคุณแม่',
      followUpCreatedRef: '',
      updates: [],
    },
    {
      id: 'd2',
      title: 'สีชุดเพื่อนเจ้าสาว',
      description: '',
      category: 'พิธี',
      waitingOn: 'เพื่อนเจ้าสาว',
      owner: 'เจ้าสาว',
      dueDate: '2026-12-19', // due soon (4 days)
      priority: 'medium',
      impacts: ['วันงาน'],
      options: [],
      status: 'not_started',
      resolutionSummary: '',
      decidedDate: '',
      decidedBy: '',
      followUpCreatedRef: '',
      updates: [],
    },
  ];

  const decSummary = summarizeDecisions(decisions, now);
  assert.equal(decSummary.openCount, 2);
  assert.equal(decSummary.waitingCount, 1);
  assert.equal(decSummary.overdueCount, 1);
  assert.equal(decSummary.dueSoonCount, 1);

  const followTask = buildFollowUpTaskFromDecision(decisions[0]);
  assert.ok(followTask.title.includes('เลือกโต๊ะจีนหรือค็อกเทล'));
  const followBudget = buildFollowUpBudgetFromDecision(decisions[0], 80000);
  assert.equal(followBudget.category, 'อาหาร');
  assert.equal(followBudget.actualAmount, 80000);

  // Feature 4: Emergency Kit
  assert.equal(EMERGENCY_KIT_DEFAULT_CATEGORIES.length, 6);
  for (const cat of EMERGENCY_KIT_DEFAULT_CATEGORIES) {
    assert.ok(
      EMERGENCY_KIT_TEMPLATE_ITEMS.some((i) => i.category === cat),
      `Template missing category ${cat}`
    );
  }
  const kitItems: EmergencyKitItem[] = [
    { id: 'k1', category: 'เย็บซ่อมชุด', name: 'เข็มกลัด', prepared: true, holder: 'มิ้นต์', notes: '', order: 1 },
    { id: 'k2', category: 'ไฟฟ้า', name: 'พาวเวอร์แบงก์', prepared: false, holder: '', notes: '', order: 2 },
  ];
  const kitSummary = summarizeEmergencyKit(kitItems);
  assert.equal(kitSummary.prepared, 1);
  assert.equal(kitSummary.missingHolder, 1);
  assert.equal(kitSummary.pct, 50);

  // Feature 5: Mobile Wedding Day Mode & Font Scale
  assert.equal(WEDDING_DAY_MODE_SECTIONS.length, 6);
  assert.equal(FONT_SCALE_OPTIONS.length, 4);

  // Feature 6: Cards & Favors Tracker
  const guests: GuestItem[] = [
    {
      id: 'g1',
      name: 'นายเอ',
      nickname: '',
      familyName: 'บ้านสมหวัง',
      group: 'ญาติ',
      side: 'เจ้าบ่าว',
      tier: 'primary',
      phone: '',
      mailingAddress: '',
      companions: 2,
      childrenCount: 1,
      dietaryRestrictions: '',
      invitationStatus: 'sent',
      rsvpStatus: 'attending',
      attendingCeremonies: [],
      tableId: '',
      envelopeAmount: 0,
      giftDescription: '',
      thankYouSent: false,
      notes: '',
    },
    {
      id: 'g2',
      name: 'นางบี',
      nickname: '',
      familyName: 'บ้านสมหวัง', // same family!
      group: 'ญาติ',
      side: 'เจ้าบ่าว',
      tier: 'primary',
      phone: '',
      mailingAddress: '',
      companions: 0,
      childrenCount: 0,
      dietaryRestrictions: '',
      invitationStatus: 'not_sent',
      rsvpStatus: 'pending',
      attendingCeremonies: [],
      tableId: '',
      envelopeAmount: 0,
      giftDescription: '',
      thankYouSent: false,
      notes: '',
    },
    {
      id: 'g3',
      name: 'เพื่อนซี',
      nickname: '',
      familyName: '',
      group: 'เพื่อน',
      side: 'เจ้าสาว',
      tier: 'primary',
      phone: '',
      mailingAddress: '',
      companions: 1,
      childrenCount: 0,
      dietaryRestrictions: '',
      invitationStatus: 'not_sent',
      rsvpStatus: 'attending',
      attendingCeremonies: [],
      tableId: '',
      envelopeAmount: 0,
      giftDescription: '',
      thankYouSent: false,
      notes: '',
    },
  ];

  // Families: บ้านสมหวัง (1) + เพื่อนซี (1) = 2
  assert.equal(computeEstimatedNeededQty(guests, 'families'), 2);
  // Attending heads: g1 (1+2+1=4) + g3 (1+1=2) = 6
  assert.equal(computeEstimatedNeededQty(guests, 'heads_attending'), 6);

  const favorItem: GiftTrackerItem = {
    id: 'gt1',
    kind: 'favor',
    name: 'น้ำผึ้งชำร่วย',
    vendorName: 'ร้านผึ้งหวาน',
    orderDate: '2026-11-01',
    expectedReceiveDate: '2026-12-01',
    orderedQty: 4, // less than 6 attending heads!
    unitPrice: 35,
    receivedQty: 4,
    distributedQty: 1,
    countBasis: 'heads_attending',
    budgetSyncedId: '',
    notes: '',
  };

  const metrics = computeGiftTrackerMetrics(favorItem, guests);
  assert.equal(metrics.remainingQty, 3);
  assert.equal(metrics.totalCost, 140);
  assert.equal(metrics.estimatedNeeded, 6);
  assert.equal(metrics.isShortfall, true);
  assert.equal(metrics.shortfallQty, 2);

  // Anti-double-count check
  const existingBudget: BudgetItem[] = [
    {
      id: 'b-fav',
      category: 'ของชำร่วย',
      title: 'น้ำผึ้งชำร่วย',
      estimatedAmount: 140,
      actualAmount: 140,
      paidAmount: 0,
      payer: 'กองกลาง',
      dueDate: '',
      vendorName: '',
      notes: '',
      installments: [],
    },
  ];
  assert.equal(findDuplicateGiftBudgetItem(favorItem, existingBudget)?.id, 'b-fav');
});
