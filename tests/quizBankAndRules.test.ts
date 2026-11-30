import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { QUIZ_QUESTIONS } from '../src/data/quizQuestions.ts';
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
  assert.equal(validateDisplayName('A'.repeat(25)), null); // sanitized & sliced to 20 chars
});

test('RTDB security rules: hardened against unauthorized reads, out-of-turn bypass, and tampering', () => {
  const rulesPath = path.resolve(process.cwd(), 'database.rules.json');
  const raw = fs.readFileSync(rulesPath, 'utf8');
  const parsed = JSON.parse(raw);

  // Never allow public .read: true or .write: true anywhere in the rule tree
  const assertNoPublicBooleans = (node: unknown, nodePath: string) => {
    if (!node || typeof node !== 'object') return;
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      if (k === '.read' || k === '.write') {
        assert.notEqual(v, true, `Public ${k}: true is forbidden at ${nodePath}`);
      } else {
        assertNoPublicBooleans(v, `${nodePath}.${k}`);
      }
    }
  };
  assertNoPublicBooleans(parsed.rules, 'rules');

  assert.equal(parsed.rules['.read'], false);
  assert.equal(parsed.rules['.write'], false);
  assert.equal(parsed.rules.rooms['.read'], false);

  const roomRule = parsed.rules.rooms['$roomCode'];
  assert.match(roomRule['.read'], /auth != null/);
  assert.match(roomRule['.read'], /\^\[A-Z0-9\]\{6\}\$/);
  // Existing room / gameState must only be readable by members
  assert.match(roomRule['.read'], /data\.child\('players'\)\.hasChild\(auth\.uid\)/);
  assert.equal(roomRule.gameState['.read'], undefined);

  // Last-player leaveRoom cleanup must not fail when players/seats become empty
  assert.match(roomRule['.validate'], /!newData\.child\('players'\)\.exists\(\)/);

  // Host must not be able to overwrite another player's name/connected fields; only isHost on transfer
  const playerWrite: string = roomRule.players['$uid']['.write'];
  assert.match(playerWrite, /\$uid === auth\.uid/);
  assert.ok(!playerWrite.includes("hostId').val() === auth.uid"));
  assert.match(roomRule.players['$uid'].isHost['.write'], /hostId'\)\.val\(\) === auth\.uid/);

  // Ensure seat release does not depend on maxPlayers
  assert.match(roomRule.seats['$seatIndex']['.write'], /data\.val\(\) === auth\.uid && !newData\.exists\(\)/);

  const gameStateRule = roomRule.gameState;
  const gsWrite: string = gameStateRule['.write'];

  // Ensure host cannot bypass turn lock unconditionally during TTT / C4 play
  assert.ok(
    !gsWrite.includes("(root.child('rooms').child($roomCode).child('hostId').val() === auth.uid ||"),
    'Host must not have unconditional write bypass on gameState'
  );
  assert.match(gsWrite, /currentTurnUid.*=== auth\.uid/);

  // Ensure TTT & C4 enforce turn change while playing and lock finished state to rematch only
  assert.match(gameStateRule.ttt['.validate'], /currentTurnUid.*!== data\.child\('currentTurnUid'\)/);
  assert.match(gameStateRule.ttt['.validate'], /data\.parent\(\)\.child\('phase'\)\.val\(\) === 'finished'/);
  assert.match(gameStateRule.c4['.validate'], /currentTurnUid.*!== data\.child\('currentTurnUid'\)/);
  assert.match(gameStateRule.c4['.validate'], /data\.parent\(\)\.child\('phase'\)\.val\(\) === 'finished'/);

  // Ensure RPS commits/reveals are write-once by owner during active round and preserved on resolve
  assert.match(gameStateRule.rps.commits['$uid']['.write'], /!data\.exists\(\)/);
  assert.match(gameStateRule.rps.commits['$uid']['.write'], /phase'\)\.val\(\) === 'choosing'/);
  assert.match(gameStateRule.rps.reveals['$uid']['.write'], /!data\.exists\(\)/);
  assert.match(gameStateRule.rps.reveals['$uid']['.write'], /commits'\)\.hasChild\(\$uid\)/);
  assert.match(gameStateRule.rps['.validate'], /commits'\)\.child\(data\.child\('p1Uid'\)/);

  // Ensure Quiz answers are write-once for active questionIndex, questionIds locked until leaderboard, and scores bounded
  assert.match(gameStateRule.quiz.answers['$qIdx']['$uid']['.write'], /!data\.exists\(\)/);
  assert.match(gameStateRule.quiz.answers['$qIdx']['$uid']['.write'], /currentIndex'\)\.val\(\) \+ ''\) === \$qIdx/);
  assert.match(gameStateRule.quiz.questionIds['$idx']['.validate'], /phase'\)\.val\(\) === 'leaderboard' \|\| newData\.val\(\) === data\.val\(\)/);
  assert.match(gameStateRule.quiz.scores['$uid']['.validate'], /% 10 === 0/);

  // Ensure player.score cannot be directly modified by clients
  assert.match(
    roomRule.players['$uid'].score['.validate'],
    /!data\.exists\(\) \? newData\.val\(\) === 0 : newData\.val\(\) === data\.val\(\)/
  );
});
