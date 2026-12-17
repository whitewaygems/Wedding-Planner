// Run with node --import tsx --test tests/wedding-regressions.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  BACKUP_FORMAT, BACKUP_SCHEMA_VERSION, BACKUP_COLLECTION_META,
  validateBackupPayload, applyBackupToLocalState, countRestoreDeletes, createBackupPayload
} from '../src/utils/backupRestore.ts';
import { firestoreMessage } from '../src/utils/firestoreErrors.ts';

const wedding = { id: 'demo', ownerId: 'a', coupleNames: 'Demo', selectedCeremonies: [] };
const empty = () => Object.fromEntries(BACKUP_COLLECTION_META.map(({ key }) => [key, []]));
const state = { ...empty(), wedding, invitation: null, decisions: [{ id: 'one', title: 'Venue' }] };
const parse = (collections, counts) => validateBackupPayload(JSON.stringify({
  format: BACKUP_FORMAT, schemaVersion: BACKUP_SCHEMA_VERSION, wedding, collections, counts
}));

test('missing categories allow merge but never replacement', () => {
  const result = parse({ guests: [] });
  assert.equal(result.ok, true);
  assert.equal(applyBackupToLocalState(state, result.payload, 'merge').nextState.decisions.length, 1);
  assert.throws(() => applyBackupToLocalState(state, result.payload, 'replace'));
  assert.equal(parse({}).ok, false);
});
test('explicit empty collection is distinct from a missing collection', () => {
  const { payload } = parse(empty());
  assert.equal(countRestoreDeletes(state, payload), 1);
  assert.deepEqual(applyBackupToLocalState(state, payload, 'replace').nextState.decisions, []);
});
test('reject duplicates, invalid IDs and inconsistent counts', () => {
  assert.equal(parse({ guests: [{ id: 'g' }, { id: 'g' }] }).ok, false);
  assert.equal(parse({ guests: [{ id: 'bad/id' }] }).ok, false);
  assert.equal(parse({ guests: [] }, { guests: 5 }).ok, false);
});
test('round trip retains all 501 guests and strips Firestore metadata', () => {
  const guests = Array.from({ length: 501 }, (_, i) => ({ id: 'guest' + i, createdAt: 1 }));
  const exported = createBackupPayload({ ...state, guests });
  const { payload } = validateBackupPayload(JSON.stringify(exported));
  assert.equal(payload.collections.guests.length, 501);
  assert.equal(payload.collections.guests[500].createdAt, undefined);
  assert.equal(countRestoreDeletes({ ...state, guests }, payload), 0);
});
test('permission messages have a section and no personal identifiers', () => {
  const message = firestoreMessage({ code: 'permission-denied', message: 'demo@invalid.test' },
    'create', 'weddings/privateID/decisions/recordID');
  assert.match(message, /เรื่องรอตัดสินใจ/);
  assert.doesNotMatch(message, /privateID|recordID|demo@/);
});
test('all private backup collections have explicit Firestore rules', () => {
  const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  for (const key of [...BACKUP_COLLECTION_META.map(x => x.key), 'members', 'auditLogs']) {
    assert.ok(rules.includes('match /' + key + '/{'), key);
  }
});
