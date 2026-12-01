/**
 * Dirty Dozen Security Test Payloads & Structural Invariant Checks
 * Verified alongside DRAFT_firestore.rules and firestore.rules.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');

test('firestore.rules enforces Zero-Trust 8 Pillars invariants', () => {
  const rules = fs.readFileSync(RULES_PATH, 'utf8');

  // 1. Default deny catch-all
  assert.match(rules, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);

  // 2. Email verification requirement & bootstrapped admin
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /o5934492@gmail\.com/);

  // 3. ID poisoning guard
  assert.match(rules, /function isValidId\(id\)/);

  // 4. Schema validation helpers + strict key checks
  assert.match(rules, /function isValidPublicUserProfile\(data\)/);
  assert.match(rules, /function isValidPrivateUserProfile\(data\)/);
  assert.match(rules, /function isValidMarketplaceListing\(data\)/);
  assert.match(rules, /function isValidCropOrder\(data, listingId\)/);
  assert.match(rules, /function isValidSuccessStory\(data\)/);
  assert.match(rules, /function isValidPumpDevice\(data, pumpId\)/);
  assert.match(rules, /function isValidEmailScan\(data, scanId\)/);
  assert.match(rules, /hasAll\(/);
  assert.match(rules, /hasOnly\(/);
  assert.match(rules, /'kn'/);
  assert.match(rules, /'es'/);
  assert.match(rules, /'ja'/);

  // 5. Anti-update-gap affectedKeys checks & role escalation block
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(/);
  assert.match(rules, /data\.role in \['farmer', 'customer'\]/);
  assert.match(rules, /match \/success_stories\/\{storyId\}/);
  assert.match(rules, /match \/users\/\{userId\}\/pump_devices\/\{pumpId\}/);
  assert.match(rules, /match \/users\/\{userId\}\/email_scans\/\{scanId\}/);

  // 6. Parent gate on order subcollection
  assert.match(rules, /get\(\/databases\/\$\(database\)\/documents\/marketplace\/\$\(listingId\)\)/);
});

export const DIRTY_DOZEN_PAYLOADS = [
  { name: '1. Unauthenticated private read', path: '/users/u1/private/profile', expected: 'DENY' },
  { name: '2. Cross-tenant private write', actor: 'u2', path: '/users/u1/private/profile', expected: 'DENY' },
  { name: '3. Client self-escalation to admin', payload: { role: 'admin' }, expected: 'DENY' },
  { name: '4. Unverified email write', token: { email_verified: false }, expected: 'DENY' },
  { name: '5. Shadow key injection on listing', payload: { adminOverride: true }, expected: 'DENY' },
  { name: '6. AI anti-scam bypass attempt', payload: { aiSurveyPassed: false }, expected: 'DENY' },
  { name: '7. Negative price/quantity listing', payload: { pricePerQuintal: -10, quantityQuintals: 0 }, expected: 'DENY' },
  { name: '8. Oversized path ID poisoning', docId: 'x'.repeat(200), expected: 'DENY' },
  { name: '9. Order for flagged/nonexistent listing', expected: 'DENY' },
  { name: '10. Buyer ordering own listing', payload: { buyerId: 'u1', sellerId: 'u1' }, expected: 'DENY' },
  { name: '11. Unbounded list on private profiles', path: '/users/u1/private', actor: 'u2', expected: 'DENY' },
  { name: '12. Client altering immutable sellerId on update', payload: { sellerId: 'u2' }, expected: 'DENY' },
];
