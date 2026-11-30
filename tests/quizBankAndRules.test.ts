import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { QUIZ_QUESTIONS } from '../src/data/quizQuestions.ts';
import { resolveFirestoreDbId } from '../src/lib/firebase.ts';
import {
  generateRoomCode,
  normalizeRoomCode,
  sanitizeDisplayName,
  validateDisplayName,
} from '../src/lib/roomService.ts';

test('Quiz question bank: 56 unique, accurate, well-formed questions across 8 categories', () => {
  assert.equal(QUIZ_QUESTIONS.length, 56);

  const ids = new Set<string>();
  const prompts = new Set<string>();
  const categories = new Map<string, number>();

  for (const q of QUIZ_QUESTIONS) {
    assert.ok(!ids.has(q.id), `Duplicate question ID: ${q.id}`);
    ids.add(q.id);

    const normalizedPrompt = q.question.trim().toLowerCase();
    assert.ok(!prompts.has(normalizedPrompt), `Duplicate prompt: ${q.question}`);
    prompts.add(normalizedPrompt);

    assert.equal(q.options.length, 4, `Question ${q.id} must have 4 options`);
    const uniqueOpts = new Set(q.options.map((o) => o.trim().toLowerCase()));
    assert.equal(uniqueOpts.size, 4, `Question ${q.id} has duplicate options`);
    for (const opt of q.options) {
      assert.ok(opt.trim().length > 0, `Question ${q.id} has empty option`);
    }

    assert.ok(
      Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex <= 3,
      `Question ${q.id} has invalid correctIndex`
    );
    assert.ok(q.explanation.trim().length >= 10, `Question ${q.id} missing explanation`);

    categories.set(q.category, (categories.get(q.category) ?? 0) + 1);
  }

  assert.equal(categories.size, 8);
  for (const [cat, count] of categories.entries()) {
    assert.equal(count, 7, `Category ${cat} should have 7 questions`);
  }
});

test('Room helpers: code generation, normalization, and display name validation', () => {
  for (let i = 0; i < 50; i++) {
    const code = generateRoomCode();
    assert.match(code, /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);
  }

  assert.equal(normalizeRoomCode(' ab-c2345 '), 'ABC234');
  assert.equal(sanitizeDisplayName('  Alex   Rivera  '), 'Alex Rivera');
  assert.equal(validateDisplayName('A'), 'Display name must be at least 2 characters.');
  assert.equal(validateDisplayName('   '), 'Display name must be at least 2 characters.');
  assert.equal(validateDisplayName('Alex'), null);
  assert.equal(validateDisplayName('A'.repeat(25)), null);
});

test('Firestore security rules: hardened against unauthorized access, out-of-turn moves, and tampering', () => {
  const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
  const rules = fs.readFileSync(rulesPath, 'utf8');

  assert.match(rules, /rules_version = '2';/);
  assert.match(rules, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);

  // Never allow public reads/writes
  assert.ok(!/allow\s+(read|write|get|list|create|update|delete)\s*:\s*if\s+true\s*;/.test(rules));
  assert.ok(!/allow\s+list\s*:\s*if\s+isSignedIn\(\)\s*;/.test(rules));

  // Verify blueprint collections are all present and secured
  for (const collectionMatch of [
    'match /test/{docId}',
    'match /players/{uid}',
    'match /rooms/{roomCode}',
    'match /members/{uid}',
    'match /sessions/{sessionId}',
    'match /submissions/{submissionId}',
    'match /results/{resultId}',
  ]) {
    assert.ok(rules.includes(collectionMatch), `Missing rule block for ${collectionMatch}`);
  }

  // Verify turn locks and finished-phase rematch gating for TTT & Connect Four
  assert.match(rules, /existing\(\)\.ttt\.currentTurnUid == request\.auth\.uid/);
  assert.match(rules, /existing\(\)\.c4\.currentTurnUid == request\.auth\.uid/);
  assert.match(rules, /incoming\(\)\.ttt\.moveCount == existing\(\)\.ttt\.moveCount \+ 1/);
  assert.match(rules, /incoming\(\)\.c4\.moveCount == existing\(\)\.c4\.moveCount \+ 1/);

  // Verify RPS commit-before-reveal and Quiz answer immutability
  assert.match(rules, /exists\(\/databases\/\$\(database\)\/documents\/rooms\/\$\(roomCode\)\/submissions\/\$\(rpsCommitDocId/);
  assert.match(rules, /sessionDoc\(roomCode\)\.data\.quiz\.currentIndex == incoming\(\)\.qIdx/);
  assert.match(rules, /allow update, delete: if false;/);

  // Verify RTDB rules artifact was removed
  assert.equal(fs.existsSync(path.resolve(process.cwd(), 'database.rules.json')), false);
});

test('Firestore DB ID resolution: preserves AI Studio database ID over default placeholder', () => {
  assert.equal(
    resolveFirestoreDbId('(default)', 'ai-studio-8a318ee5-5841-40e8-83fe-18fe9ff46468'),
    'ai-studio-8a318ee5-5841-40e8-83fe-18fe9ff46468'
  );
  assert.equal(
    resolveFirestoreDbId(undefined, 'ai-studio-8a318ee5-5841-40e8-83fe-18fe9ff46468'),
    'ai-studio-8a318ee5-5841-40e8-83fe-18fe9ff46468'
  );
  assert.equal(
    resolveFirestoreDbId('custom-fs-db', 'ai-studio-8a318ee5-5841-40e8-83fe-18fe9ff46468'),
    'custom-fs-db'
  );
});
