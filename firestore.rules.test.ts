import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');

test('firestore.rules exists and enforces Global Safety Net and RBAC Master Gate', () => {
  const rules = fs.readFileSync(rulesPath, 'utf8');
  assert.match(rules, /rules_version = '2';/);
  assert.match(rules, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /function isWeddingMember\(weddingId\)/);
  assert.match(rules, /function canEditWedding\(weddingId\)/);
  assert.match(rules, /function isWeddingOwner\(weddingId\)/);
});

test('every collection path in firebase-blueprint.json is secured in firestore.rules', () => {
  const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8'));
  const rules = fs.readFileSync(rulesPath, 'utf8');
  const expectedMatchFragments = [
    'match /users/{userId}/memberships/{weddingId}',
    'match /inviteCodes/{inviteCode}',
    'match /weddings/{weddingId}',
    'match /members/{memberId}',
    'match /tasks/{taskId}',
    'match /ceremonies/{ceremonyId}',
    'match /budgetItems/{itemId}',
    'match /outboundEnvelopes/{envelopeId}',
    'match /auspiciousItems/{itemId}',
    'match /guests/{guestId}',
    'match /tables/{tableId}',
    'match /vendors/{vendorId}',
    'match /scheduleItems/{itemId}',
    'match /dayOps/{docId}',
    'match /postItems/{itemId}',
    'match /helpers/{helperId}',
    'match /travelGroups/{groupId}',
    'match /shuttles/{shuttleId}',
    'match /photoShots/{shotId}',
    'match /morningPrepItems/{itemId}',
    'match /postDocItems/{itemId}',
    'match /publicInvitations/{weddingId}',
    'match /rsvps/{rsvpId}',
    'match /guestbook/{wishId}',
  ];

  assert.equal(Object.keys(blueprint.firestore).length, expectedMatchFragments.length);
  for (const frag of expectedMatchFragments) {
    assert.ok(rules.includes(frag), `Missing match block: ${frag}`);
  }
});

test('public invitation prevents listing, RSVP guards self-edit via editToken rotation, and guestbook enforces moderation', () => {
  const rules = fs.readFileSync(rulesPath, 'utf8');
  assert.match(rules, /match \/publicInvitations\/\{weddingId\}[\s\S]*?allow list: if false;/);
  assert.match(rules, /match \/rsvps\/\{rsvpId\}[\s\S]*?allow get: if isValidId\(weddingId\) && isValidId\(rsvpId\) && isWeddingMember\(weddingId\);/);
  assert.match(rules, /match \/rsvps\/\{rsvpId\}[\s\S]*?allow list: if isValidId\(weddingId\) && isWeddingMember\(weddingId\);/);
  assert.match(rules, /incoming\(\)\.lastEditProof == existing\(\)\.editToken/);
  assert.match(rules, /incoming\(\)\.editToken != existing\(\)\.editToken/);
  assert.match(rules, /match \/guestbook\/\{wishId\}[\s\S]*?allow update: if false;/);
  assert.match(rules, /match \/guestbook\/\{wishId\}[\s\S]*?allow delete: if isValidId\(weddingId\) && isValidId\(wishId\) && canEditWedding\(weddingId\);/);
});

test('upgraded domain schemas, new private subcollections, and Dirty Dozen defenses are enforced', () => {
  const rules = fs.readFileSync(rulesPath, 'utf8');
  assert.match(rules, /keys\(\)\.hasOnly\(/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(/);
  assert.match(rules, /incoming\(\)\.ownerId == existing\(\)\.ownerId/);
  assert.match(rules, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rules, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rules, /data\.spouseNationality in \['thai-thai', 'thai-foreign', 'foreign-foreign'\]/);
  assert.match(rules, /data\.phase in \['12\+', '6-12', '3-6', '2-3', '1m', '2w', '1w', 'wedding-day', 'post-wedding'\]/);
  assert.match(rules, /data\.kind in \['registration', 'rental', 'settlement', 'thankyou', 'media'\]/);
  assert.match(rules, /data\.tier in \['primary', 'waitlist'\]/);
  assert.match(rules, /data\.theme in \['rose-cream', 'sage-linen', 'champagne-ivory', 'warm-earth'\]/);
  assert.match(rules, /match \/outboundEnvelopes\/\{envelopeId\}[\s\S]*?allow get: if isValidId\(weddingId\) && isValidId\(envelopeId\) && isWeddingMember\(weddingId\);/);
  assert.match(rules, /match \/auspiciousItems\/\{itemId\}[\s\S]*?allow get: if isValidId\(weddingId\) && isValidId\(itemId\) && isWeddingMember\(weddingId\);/);
  assert.match(rules, /data\.status in \['not_prepared', 'prepared', 'handed'\]/);
  assert.match(rules, /data\.kind in \['auspicious', 'convenient'\]/);

  // Features #5-#9 strictly private RBAC & zero PII document fields
  assert.match(rules, /match \/helpers\/\{helperId\}[\s\S]*?allow get: if isValidId\(weddingId\) && isValidId\(helperId\) && isWeddingMember\(weddingId\);/);
  assert.match(rules, /match \/travelGroups\/\{groupId\}[\s\S]*?allow get: if isValidId\(weddingId\) && isValidId\(groupId\) && isWeddingMember\(weddingId\);/);
  assert.match(rules, /match \/shuttles\/\{shuttleId\}[\s\S]*?allow get: if isValidId\(weddingId\) && isValidId\(shuttleId\) && isWeddingMember\(weddingId\);/);
  assert.match(rules, /match \/photoShots\/\{shotId\}[\s\S]*?allow get: if isValidId\(weddingId\) && isValidId\(shotId\) && isWeddingMember\(weddingId\);/);
  assert.match(rules, /match \/morningPrepItems\/\{itemId\}[\s\S]*?allow get: if isValidId\(weddingId\) && isValidId\(itemId\) && isWeddingMember\(weddingId\);/);
  assert.match(rules, /match \/postDocItems\/\{itemId\}[\s\S]*?allow get: if isValidId\(weddingId\) && isValidId\(itemId\) && isWeddingMember\(weddingId\);/);
  assert.doesNotMatch(rules, /idCardNumber|nationalId|passportNumber|documentFileUrl/);
});
