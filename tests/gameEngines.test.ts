import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyConnectFourMove,
  applyTicTacToeMove,
  C4_COLS,
  C4_ROWS,
  checkConnectFourWinner,
  checkTicTacToeWinner,
  computeDeterministicQuizScores,
  computeRpsCommitHash,
  createInitialConnectFourState,
  createInitialQuizState,
  createInitialRoomGameState,
  createInitialRpsState,
  createInitialTicTacToeState,
  findAvailableConnectFourRow,
  generateRpsSalt,
  QUIZ_MATCH_LENGTH,
  resolveRpsChoices,
  selectQuizQuestionIds,
  TTT_WIN_LINES,
} from '../src/lib/gameEngines.ts';
import { QUIZ_QUESTIONS, QUIZ_QUESTIONS_BY_ID } from '../src/data/quizQuestions.ts';
import { PlayerInfo, RpsChoice } from '../src/types/game.ts';

test('Tic Tac Toe: initializes empty 3x3 board and rejects invalid/out-of-turn/occupied moves', () => {
  const init = createInitialTicTacToeState('u1', 'u2');
  assert.equal(init.board, '---------');
  assert.equal(init.currentTurnUid, 'u1');
  assert.equal(init.winnerSymbol, null);
  assert.equal(init.moveCount, 0);

  // Out of turn
  assert.throws(() => applyTicTacToeMove(init, 'u2', 0), /not your turn/i);
  // Invalid index
  assert.throws(() => applyTicTacToeMove(init, 'u1', -1), /Invalid board cell/);
  assert.throws(() => applyTicTacToeMove(init, 'u1', 9), /Invalid board cell/);
  assert.throws(() => applyTicTacToeMove(init, 'u1', 1.5), /Invalid board cell/);

  // Valid first move by u1
  const m1 = applyTicTacToeMove(init, 'u1', 4);
  assert.equal(m1.finished, false);
  assert.equal(m1.nextState.board, '----X----');
  assert.equal(m1.nextState.currentTurnUid, 'u2');

  // u1 cannot move twice consecutively
  assert.throws(() => applyTicTacToeMove(m1.nextState, 'u1', 0), /not your turn/i);

  // u2 cannot play on occupied cell 4
  assert.throws(() => applyTicTacToeMove(m1.nextState, 'u2', 4), /already occupied/i);

  // Non-member cannot play even if spoofed
  assert.throws(
    () => applyTicTacToeMove({ ...init, currentTurnUid: 'intruder' }, 'intruder', 0),
    /Only active players/
  );
});

test('Tic Tac Toe: detects all 8 winning lines for X and O and blocks post-end moves', () => {
  for (const line of TTT_WIN_LINES) {
    const chars = Array(9).fill('-');
    for (const idx of line) chars[idx] = 'X';
    const resX = checkTicTacToeWinner(chars.join(''));
    assert.deepEqual(resX, { symbol: 'X', line });

    const charsO = Array(9).fill('-');
    for (const idx of line) charsO[idx] = 'O';
    const resO = checkTicTacToeWinner(charsO.join(''));
    assert.deepEqual(resO, { symbol: 'O', line });
  }

  // Play full winning sequence: X plays 0, 1, 2; O plays 3, 4
  let state = createInitialTicTacToeState('pX', 'pO');
  state = applyTicTacToeMove(state, 'pX', 0).nextState;
  state = applyTicTacToeMove(state, 'pO', 3).nextState;
  state = applyTicTacToeMove(state, 'pX', 1).nextState;
  state = applyTicTacToeMove(state, 'pO', 4).nextState;
  const winTurn = applyTicTacToeMove(state, 'pX', 2);

  assert.equal(winTurn.finished, true);
  assert.equal(winTurn.nextState.winnerUid, 'pX');
  assert.equal(winTurn.nextState.winnerSymbol, 'X');
  assert.deepEqual(winTurn.nextState.winningLine, [0, 1, 2]);
  assert.equal(winTurn.nextState.stats.pX.wins, 1);
  assert.equal(winTurn.nextState.stats.pO.losses, 1);

  // Post-end move blocked
  assert.throws(() => applyTicTacToeMove(winTurn.nextState, 'pO', 5), /already ended/i);

  // Rematch preserves stats and alternates starter
  const rematch = createInitialTicTacToeState('pX', 'pO', winTurn.nextState.stats, 'pO');
  assert.equal(rematch.board, '---------');
  assert.equal(rematch.currentTurnUid, 'pO');
  assert.equal(rematch.stats.pX.wins, 1);
});

test('Tic Tac Toe: detects full 9-move draw cleanly', () => {
  // Draw sequence: X: 0,2,3,7,8 | O: 1,4,5,6
  // Board: X O X / X O O / O X X -> no 3-in-a-row
  const moves: Array<[string, number]> = [
    ['pX', 0],
    ['pO', 1],
    ['pX', 2],
    ['pO', 4],
    ['pX', 3],
    ['pO', 5],
    ['pX', 7],
    ['pO', 6],
    ['pX', 8],
  ];
  let state = createInitialTicTacToeState('pX', 'pO');
  let finished = false;
  for (const [uid, cell] of moves) {
    const res = applyTicTacToeMove(state, uid, cell);
    state = res.nextState;
    finished = res.finished;
  }
  assert.equal(finished, true);
  assert.equal(state.winnerSymbol, 'draw');
  assert.equal(state.winnerUid, null);
  assert.equal(state.stats.pX.draws, 1);
  assert.equal(state.stats.pO.draws, 1);
  assert.throws(() => applyTicTacToeMove(state, 'pO', 0), /already ended/i);
});

test('Rock Paper Scissors: resolves all 9 choice outcomes and timeout cases accurately', async () => {
  const choices: RpsChoice[] = ['rock', 'paper', 'scissors'];
  const expectedWinner: Record<RpsChoice, Record<RpsChoice, string | null>> = {
    rock: { rock: null, paper: 'p2', scissors: 'p1' },
    paper: { rock: 'p1', paper: null, scissors: 'p2' },
    scissors: { rock: 'p2', paper: 'p1', scissors: null },
  };

  for (const c1 of choices) {
    for (const c2 of choices) {
      const outcome = resolveRpsChoices('p1', 'p2', c1, c2);
      assert.equal(outcome.winnerUid, expectedWinner[c1][c2]);
      assert.equal(outcome.resultType, expectedWinner[c1][c2] === null ? 'draw' : 'win');
    }
  }

  const t1 = resolveRpsChoices('p1', 'p2', 'timeout', 'rock');
  assert.equal(t1.winnerUid, 'p2');
  assert.equal(t1.resultType, 'timeout_win');

  const t2 = resolveRpsChoices('p1', 'p2', 'paper', 'timeout');
  assert.equal(t2.winnerUid, 'p1');
  assert.equal(t2.resultType, 'timeout_win');

  const tBoth = resolveRpsChoices('p1', 'p2', 'timeout', 'timeout');
  assert.equal(tBoth.winnerUid, null);
  assert.equal(tBoth.resultType, 'double_timeout');

  // Cryptographic commit-reveal hash checks
  const salt = generateRpsSalt();
  assert.equal(salt.length, 32);
  const hash = await computeRpsCommitHash(1, 'rock', salt);
  assert.match(hash, /^[a-f0-9]{64}$/);
  assert.equal(await computeRpsCommitHash(1, 'rock', salt), hash);
  assert.notEqual(await computeRpsCommitHash(1, 'paper', salt), hash);
  assert.notEqual(await computeRpsCommitHash(2, 'rock', salt), hash);

  const init = createInitialRpsState('p1', 'p2');
  assert.equal(init.outcome, null);
  assert.ok(init.deadlineAt > Date.now());
});

test('Quiz Battle: selects 10 unique questions and scores 4-player match deterministically', () => {
  const ids = selectQuizQuestionIds(QUIZ_MATCH_LENGTH);
  assert.equal(ids.length, 10);
  assert.equal(new Set(ids).size, 10);
  for (const id of ids) {
    assert.ok(QUIZ_QUESTIONS_BY_ID[id], `Question ${id} missing from map`);
  }

  const state = createInitialQuizState(['p1', 'p2', 'p3', 'p4']);
  assert.deepEqual(state.scores, { p1: 0, p2: 0, p3: 0, p4: 0 });
  assert.equal(state.currentIndex, 0);

  const q0 = QUIZ_QUESTIONS_BY_ID[state.questionIds[0]];
  const q1 = QUIZ_QUESTIONS_BY_ID[state.questionIds[1]];
  const wrong0 = (q0.correctIndex + 1) % 4;
  const wrong1 = (q1.correctIndex + 2) % 4;

  const answers = {
    '0': {
      p1: { selectedIndex: q0.correctIndex, answeredAt: 1000 },
      p2: { selectedIndex: wrong0, answeredAt: 1100 },
      p3: { selectedIndex: q0.correctIndex, answeredAt: 1200 },
      // p4 timed out
    },
    '1': {
      p1: { selectedIndex: q1.correctIndex, answeredAt: 2000 },
      p2: { selectedIndex: q1.correctIndex, answeredAt: 2100 },
      p3: { selectedIndex: wrong1, answeredAt: 2200 },
      p4: { selectedIndex: wrong1, answeredAt: 2300 },
    },
  };

  const scoresAfterQ0 = computeDeterministicQuizScores(
    state.questionIds,
    0,
    answers,
    ['p1', 'p2', 'p3', 'p4']
  );
  assert.deepEqual(scoresAfterQ0, { p1: 10, p2: 0, p3: 10, p4: 0 });

  const scoresAfterQ1 = computeDeterministicQuizScores(
    state.questionIds,
    1,
    answers,
    ['p1', 'p2', 'p3', 'p4']
  );
  assert.deepEqual(scoresAfterQ1, { p1: 20, p2: 10, p3: 10, p4: 0 });
});

test('Connect Four: enforces 7x6 gravity, rejects full columns & out-of-turn, detects all 4 win directions and draws', () => {
  let state = createInitialConnectFourState('red', 'yel');
  assert.equal(state.board.length, C4_COLS * C4_ROWS);
  assert.equal(state.currentTurnUid, 'red');

  // Out of turn
  assert.throws(() => applyConnectFourMove(state, 'yel', 0), /not your turn/i);

  // Gravity: first drop in col 0 goes to bottom row 5
  const d1 = applyConnectFourMove(state, 'red', 0);
  assert.equal(d1.nextState.lastMove?.row, 5);
  assert.equal(d1.nextState.lastMove?.col, 0);
  state = d1.nextState;

  // Fill column 0 completely (6 discs)
  state = applyConnectFourMove(state, 'yel', 0).nextState; // row 4
  state = applyConnectFourMove(state, 'red', 0).nextState; // row 3
  state = applyConnectFourMove(state, 'yel', 0).nextState; // row 2
  state = applyConnectFourMove(state, 'red', 0).nextState; // row 1
  state = applyConnectFourMove(state, 'yel', 0).nextState; // row 0
  assert.equal(findAvailableConnectFourRow(state.board, 0), -1);
  assert.throws(() => applyConnectFourMove(state, 'red', 0), /column is full/i);

  // Horizontal win on edge columns 3,4,5,6
  const hGrid = Array.from({ length: 6 }, () => Array(7).fill('.'));
  hGrid[5][3] = 'R';
  hGrid[5][4] = 'R';
  hGrid[5][5] = 'R';
  hGrid[5][6] = 'R';
  const hWin = checkConnectFourWinner(hGrid.flat().join(''));
  assert.equal(hWin?.color, 'R');
  assert.deepEqual(hWin?.cells, [38, 39, 40, 41]);

  // Vertical win on right-edge column 6
  const vGrid = Array.from({ length: 6 }, () => Array(7).fill('.'));
  vGrid[2][6] = 'Y';
  vGrid[3][6] = 'Y';
  vGrid[4][6] = 'Y';
  vGrid[5][6] = 'Y';
  const vWin = checkConnectFourWinner(vGrid.flat().join(''));
  assert.equal(vWin?.color, 'Y');
  assert.deepEqual(vWin?.cells, [20, 27, 34, 41]);

  // Descending diagonal (\)
  const dDesc = Array.from({ length: 6 }, () => Array(7).fill('.'));
  dDesc[0][0] = 'R';
  dDesc[1][1] = 'R';
  dDesc[2][2] = 'R';
  dDesc[3][3] = 'R';
  const descWin = checkConnectFourWinner(dDesc.flat().join(''));
  assert.equal(descWin?.color, 'R');
  assert.deepEqual(descWin?.cells, [0, 8, 16, 24]);

  // Ascending diagonal (/)
  const dAsc = Array.from({ length: 6 }, () => Array(7).fill('.'));
  dAsc[5][3] = 'Y';
  dAsc[4][4] = 'Y';
  dAsc[3][5] = 'Y';
  dAsc[2][6] = 'Y';
  const ascWin = checkConnectFourWinner(dAsc.flat().join(''));
  assert.equal(ascWin?.color, 'Y');

  // Full 42-move draw without 4-in-a-row:
  // Alternating columns R Y R Y R Y R paired in 2-row bands so no row/col/diag reaches 4
  const bandA = ['R', 'Y', 'R', 'Y', 'R', 'Y', 'R'];
  const bandB = ['Y', 'R', 'Y', 'R', 'Y', 'R', 'Y'];
  const drawRows = [bandA, bandA, bandB, bandB, bandA, bandA];
  assert.equal(checkConnectFourWinner(drawRows.flat().join('')), null);

  // Simulate 41 moves pre-filled and drop the 42nd disc via applyConnectFourMove
  const almostFull = drawRows.map((r) => [...r]);
  const lastColor = almostFull[0][6]; // 'Y'
  almostFull[0][6] = '.';
  const preDrawState = {
    ...createInitialConnectFourState('red', 'yel'),
    board: almostFull.flat().join(''),
    currentTurnUid: lastColor === 'R' ? 'red' : 'yel',
    moveCount: 41,
  };
  const drawTurn = applyConnectFourMove(preDrawState, lastColor === 'R' ? 'red' : 'yel', 6);
  assert.equal(drawTurn.finished, true);
  assert.equal(drawTurn.nextState.winnerColor, 'draw');
  assert.equal(drawTurn.nextState.stats.red.draws, 1);
  assert.equal(drawTurn.nextState.stats.yel.draws, 1);
  assert.throws(() => applyConnectFourMove(drawTurn.nextState, 'red', 1), /already ended/i);
});

test('Room gameState factory creates valid initial states for all 4 games', () => {
  const players: PlayerInfo[] = [
    { uid: 'u1', name: 'Alex', seatIndex: 0, isHost: true, connected: true, joinedAt: 1, lastSeen: 1, score: 0 },
    { uid: 'u2', name: 'Sam', seatIndex: 1, isHost: false, connected: true, joinedAt: 2, lastSeen: 2, score: 0 },
    { uid: 'u3', name: 'Kai', seatIndex: 2, isHost: false, connected: true, joinedAt: 3, lastSeen: 3, score: 0 },
  ];

  const ttt = createInitialRoomGameState('tic-tac-toe', players.slice(0, 2));
  assert.equal(ttt.phase, 'playing');
  assert.equal(ttt.ttt?.board, '---------');

  const rps = createInitialRoomGameState('rock-paper-scissors', players.slice(0, 2));
  assert.equal(rps.phase, 'choosing');
  assert.ok(rps.rps);

  const quiz = createInitialRoomGameState('quiz-battle', players);
  assert.equal(quiz.phase, 'question');
  assert.equal(quiz.quiz?.questionIds.length, 10);
  assert.equal(Object.keys(quiz.quiz?.scores || {}).length, 3);

  const c4 = createInitialRoomGameState('connect-four', players.slice(0, 2));
  assert.equal(c4.phase, 'playing');
  assert.equal(c4.c4?.board.length, 42);
  assert.equal(QUIZ_QUESTIONS.length, 56);
});
