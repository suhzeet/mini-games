import { get, ref, runTransaction, serverTimestamp } from 'firebase/database';
import { ensureAnonymousAuth, getServerNow, rtdb } from './firebase';
import {
  applyConnectFourMove,
  applyTicTacToeMove,
  computeDeterministicQuizScores,
  computeRpsCommitHash,
  createInitialConnectFourState,
  createInitialQuizState,
  createInitialRpsState,
  createInitialTicTacToeState,
  generateRpsSalt,
  QUIZ_MATCH_LENGTH,
  QUIZ_QUESTION_SECONDS,
  QUIZ_REVEAL_SECONDS,
  resolveRpsChoices,
  RPS_ROUND_SECONDS,
  sortPlayersBySeat,
} from './gameEngines';
import { RoomData, RoomGameState, RpsChoice } from '../types/game';

const RPS_STORAGE_PREFIX = 'fgh_rps_secret';

export interface StoredRpsSecret {
  round: number;
  choice: RpsChoice;
  salt: string;
}

function getRpsStorageKey(roomCode: string, round: number, uid: string): string {
  return `${RPS_STORAGE_PREFIX}_${roomCode}_${round}_${uid}`;
}

export function getStoredRpsSecret(
  roomCode: string,
  round: number,
  uid: string
): StoredRpsSecret | null {
  try {
    const raw = sessionStorage.getItem(getRpsStorageKey(roomCode, round, uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredRpsSecret;
    if (
      parsed.round === round &&
      (parsed.choice === 'rock' || parsed.choice === 'paper' || parsed.choice === 'scissors') &&
      typeof parsed.salt === 'string'
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function saveStoredRpsSecret(roomCode: string, uid: string, secret: StoredRpsSecret): void {
  try {
    sessionStorage.setItem(
      getRpsStorageKey(roomCode, secret.round, uid),
      JSON.stringify(secret)
    );
  } catch {
    // Ignore storage issues
  }
}

// ==========================================
// 1. TIC TAC TOE ACTIONS
// ==========================================

export async function makeTicTacToeMove(roomCode: string, cellIndex: number): Promise<void> {
  const user = await ensureAnonymousAuth();
  const gameStateRef = ref(rtdb, `rooms/${roomCode}/gameState`);

  const tx = await runTransaction(gameStateRef, (current: RoomGameState | null) => {
    if (!current || !current.ttt || current.phase !== 'playing') {
      return; // Abort invalid state
    }
    try {
      const { nextState, finished } = applyTicTacToeMove(current.ttt, user.uid, cellIndex);
      return {
        ...current,
        phase: finished ? 'finished' : 'playing',
        ttt: nextState,
      };
    } catch {
      return; // Abort invalid/out-of-turn move
    }
  });

  if (!tx.committed) {
    throw new Error('Move could not be applied. Make sure it is your turn and the cell is empty.');
  }
}

export async function restartTicTacToe(roomCode: string): Promise<void> {
  const user = await ensureAnonymousAuth();
  const roomSnap = await get(ref(rtdb, `rooms/${roomCode}`));
  if (!roomSnap.exists()) throw new Error('Room no longer exists.');
  const room = roomSnap.val() as RoomData;
  const players = sortPlayersBySeat(room.players);
  if (players.length < 2) {
    throw new Error('Two players are required to start a rematch.');
  }
  if (!room.players?.[user.uid]) {
    throw new Error('You are not a member of this room.');
  }

  const gameStateRef = ref(rtdb, `rooms/${roomCode}/gameState`);
  const tx = await runTransaction(gameStateRef, (current: RoomGameState | null) => {
    if (!current || !current.ttt || current.phase !== 'finished') {
      return;
    }
    const prev = current.ttt;
    const p1 = prev.playerXUid;
    const p2 = prev.playerOUid;
    const nextStarter = prev.startingUid === p1 ? p2 : p1;
    return {
      phase: 'playing',
      round: current.round + 1,
      startedAt: getServerNow(),
      ttt: createInitialTicTacToeState(p1, p2, prev.stats, nextStarter),
    };
  });

  if (!tx.committed) {
    throw new Error('Could not start rematch right now.');
  }
}

// ==========================================
// 2. ROCK PAPER SCISSORS ACTIONS
// ==========================================

export async function submitRpsChoice(
  roomCode: string,
  round: number,
  choice: RpsChoice
): Promise<void> {
  const user = await ensureAnonymousAuth();
  const existingLocal = getStoredRpsSecret(roomCode, round, user.uid);
  if (existingLocal) {
    // Ensure reveal can still use original secret if a commit transaction previously succeeded
    const commitSnap = await get(ref(rtdb, `rooms/${roomCode}/gameState/rps/commits/${user.uid}`));
    if (commitSnap.exists()) {
      throw new Error('Your choice for this round is already locked.');
    }
  }

  const salt = generateRpsSalt();
  const hash = await computeRpsCommitHash(round, choice, salt);

  const commitRef = ref(rtdb, `rooms/${roomCode}/gameState/rps/commits/${user.uid}`);
  const tx = await runTransaction(commitRef, (existing) => {
    if (existing !== null) {
      return; // Write-once: already locked in
    }
    return {
      hash,
      committedAt: serverTimestamp(),
    };
  });

  if (!tx.committed) {
    throw new Error('Your choice for this round is already locked.');
  }

  saveStoredRpsSecret(roomCode, user.uid, { round, choice, salt });
}

export async function revealRpsChoice(roomCode: string, round: number): Promise<void> {
  const user = await ensureAnonymousAuth();
  const secret = getStoredRpsSecret(roomCode, round, user.uid);
  if (!secret) return;

  const revealRef = ref(rtdb, `rooms/${roomCode}/gameState/rps/reveals/${user.uid}`);
  await runTransaction(revealRef, (existing) => {
    if (existing !== null) {
      return; // Already revealed
    }
    return {
      choice: secret.choice,
      salt: secret.salt,
    };
  });
}

export async function resolveRpsRound(roomCode: string): Promise<void> {
  await ensureAnonymousAuth();
  const gameStateRef = ref(rtdb, `rooms/${roomCode}/gameState`);
  const snap = await get(gameStateRef);
  if (!snap.exists()) return;

  const current = snap.val() as RoomGameState;
  if (!current.rps || current.phase === 'finished') return;

  const rps = current.rps;
  const { p1Uid, p2Uid } = rps;
  const commits = rps.commits || {};
  const reveals = rps.reveals || {};
  const now = getServerNow();
  const bothRevealed = Boolean(reveals[p1Uid] && reveals[p2Uid]);
  const timedOut = now >= rps.deadlineAt + 800;

  if (!bothRevealed && !timedOut) return;

  // Verify reveal hashes asynchronously before atomic transaction
  let p1Choice: RpsChoice | 'timeout' = 'timeout';
  let p2Choice: RpsChoice | 'timeout' = 'timeout';

  if (reveals[p1Uid] && commits[p1Uid]) {
    const expected = await computeRpsCommitHash(
      current.round,
      reveals[p1Uid].choice,
      reveals[p1Uid].salt
    );
    if (expected === commits[p1Uid].hash) {
      p1Choice = reveals[p1Uid].choice;
    }
  }

  if (reveals[p2Uid] && commits[p2Uid]) {
    const expected = await computeRpsCommitHash(
      current.round,
      reveals[p2Uid].choice,
      reveals[p2Uid].salt
    );
    if (expected === commits[p2Uid].hash) {
      p2Choice = reveals[p2Uid].choice;
    }
  }

  // If one player committed before timeout but hasn't posted reveal yet, wait briefly unless timed out
  if (!bothRevealed && commits[p1Uid] && commits[p2Uid] && now < rps.deadlineAt + 3500) {
    return;
  }

  const outcome = resolveRpsChoices(p1Uid, p2Uid, p1Choice, p2Choice);

  await runTransaction(gameStateRef, (live: RoomGameState | null) => {
    if (!live || !live.rps || live.phase === 'finished' || live.round !== current.round) {
      return;
    }
    const stats = {
      [p1Uid]: { ...(live.rps.stats?.[p1Uid] ?? { wins: 0, losses: 0, draws: 0 }) },
      [p2Uid]: { ...(live.rps.stats?.[p2Uid] ?? { wins: 0, losses: 0, draws: 0 }) },
    };

    if (outcome.winnerUid === p1Uid) {
      stats[p1Uid].wins += 1;
      stats[p2Uid].losses += 1;
    } else if (outcome.winnerUid === p2Uid) {
      stats[p2Uid].wins += 1;
      stats[p1Uid].losses += 1;
    } else if (outcome.resultType === 'draw') {
      stats[p1Uid].draws += 1;
      stats[p2Uid].draws += 1;
    }

    return {
      ...live,
      phase: 'finished',
      rps: {
        ...live.rps,
        outcome,
        stats,
      },
    };
  });
}

export async function restartRpsRound(roomCode: string): Promise<void> {
  const user = await ensureAnonymousAuth();
  const roomSnap = await get(ref(rtdb, `rooms/${roomCode}`));
  if (!roomSnap.exists()) throw new Error('Room no longer exists.');
  const room = roomSnap.val() as RoomData;
  if (!room.players?.[user.uid]) throw new Error('You are not a member of this room.');

  const gameStateRef = ref(rtdb, `rooms/${roomCode}/gameState`);
  const tx = await runTransaction(gameStateRef, (current: RoomGameState | null) => {
    if (!current || !current.rps || current.phase !== 'finished') {
      return;
    }
    const prev = current.rps;
    return {
      phase: 'choosing',
      round: current.round + 1,
      startedAt: getServerNow(),
      rps: {
        ...createInitialRpsState(prev.p1Uid, prev.p2Uid, prev.stats),
        deadlineAt: getServerNow() + RPS_ROUND_SECONDS * 1000,
      },
    };
  });

  if (!tx.committed) {
    throw new Error('Could not start next round.');
  }
}

// ==========================================
// 3. QUIZ BATTLE ACTIONS
// ==========================================

export async function submitQuizAnswer(
  roomCode: string,
  questionIndex: number,
  selectedIndex: number
): Promise<void> {
  if (selectedIndex < 0 || selectedIndex > 3 || !Number.isInteger(selectedIndex)) {
    throw new Error('Invalid answer selection.');
  }
  const user = await ensureAnonymousAuth();
  const answerRef = ref(
    rtdb,
    `rooms/${roomCode}/gameState/quiz/answers/${questionIndex}/${user.uid}`
  );

  const tx = await runTransaction(answerRef, (existing) => {
    if (existing !== null) {
      return; // Write-once: lock after submission
    }
    return {
      selectedIndex,
      answeredAt: getServerNow(),
    };
  });

  if (!tx.committed) {
    throw new Error('You have already submitted an answer for this question.');
  }
}

export async function advanceQuizPhase(roomCode: string, forceRevealAdvance = false): Promise<void> {
  await ensureAnonymousAuth();
  const roomSnap = await get(ref(rtdb, `rooms/${roomCode}`));
  if (!roomSnap.exists()) return;
  const room = roomSnap.val() as RoomData;
  const activePlayerUids = Object.keys(room.players || {});

  const gameStateRef = ref(rtdb, `rooms/${roomCode}/gameState`);
  await runTransaction(gameStateRef, (current: RoomGameState | null) => {
    if (!current || !current.quiz) return;
    const quiz = current.quiz;
    const now = getServerNow();
    const idx = quiz.currentIndex;

    if (current.phase === 'question') {
      const qAnswers = quiz.answers?.[String(idx)] || {};
      const allAnswered =
        activePlayerUids.length > 0 && activePlayerUids.every((uid) => Boolean(qAnswers[uid]));
      const timedOut = now >= quiz.questionDeadlineAt;

      if (!allAnswered && !timedOut) {
        return;
      }

      const allScoreUids = Array.from(
        new Set([...activePlayerUids, ...Object.keys(quiz.scores || {})])
      );
      const nextScores = computeDeterministicQuizScores(
        quiz.questionIds,
        idx,
        quiz.answers,
        allScoreUids
      );

      return {
        ...current,
        phase: 'reveal',
        quiz: {
          ...quiz,
          scores: nextScores,
          revealDeadlineAt: now + QUIZ_REVEAL_SECONDS * 1000,
        },
      };
    }

    if (current.phase === 'reveal') {
      if (!forceRevealAdvance && now < quiz.revealDeadlineAt) {
        return;
      }

      if (idx + 1 >= quiz.questionIds.length || idx + 1 >= QUIZ_MATCH_LENGTH) {
        return {
          ...current,
          phase: 'leaderboard',
        };
      }

      const nextIndex = idx + 1;
      return {
        ...current,
        phase: 'question',
        round: nextIndex + 1,
        quiz: {
          ...quiz,
          currentIndex: nextIndex,
          questionDeadlineAt: now + QUIZ_QUESTION_SECONDS * 1000,
          revealDeadlineAt: 0,
        },
      };
    }

    return;
  });
}

export async function restartQuizBattle(roomCode: string): Promise<void> {
  const user = await ensureAnonymousAuth();
  const roomSnap = await get(ref(rtdb, `rooms/${roomCode}`));
  if (!roomSnap.exists()) throw new Error('Room no longer exists.');
  const room = roomSnap.val() as RoomData;
  if (room.hostId !== user.uid) {
    throw new Error('Only the room host can start a new Quiz Battle match.');
  }

  const players = sortPlayersBySeat(room.players);
  if (players.length < 2) {
    throw new Error('At least 2 players are required to play Quiz Battle.');
  }

  const gameStateRef = ref(rtdb, `rooms/${roomCode}/gameState`);
  const tx = await runTransaction(gameStateRef, (current: RoomGameState | null) => {
    if (!current || current.phase !== 'leaderboard') return;
    const now = getServerNow();
    const freshQuiz = createInitialQuizState(players.map((p) => p.uid));
    return {
      phase: 'question',
      round: current.round + 1,
      startedAt: now,
      quiz: {
        ...freshQuiz,
        questionDeadlineAt: now + QUIZ_QUESTION_SECONDS * 1000,
      },
    };
  });

  if (!tx.committed) {
    throw new Error('Could not restart Quiz Battle.');
  }
}

// ==========================================
// 4. CONNECT FOUR ACTIONS
// ==========================================

export async function makeConnectFourMove(roomCode: string, col: number): Promise<void> {
  const user = await ensureAnonymousAuth();
  const gameStateRef = ref(rtdb, `rooms/${roomCode}/gameState`);

  const tx = await runTransaction(gameStateRef, (current: RoomGameState | null) => {
    if (!current || !current.c4 || current.phase !== 'playing') {
      return;
    }
    try {
      const { nextState, finished } = applyConnectFourMove(current.c4, user.uid, col);
      return {
        ...current,
        phase: finished ? 'finished' : 'playing',
        c4: nextState,
      };
    } catch {
      return; // Abort invalid/full/out-of-turn move
    }
  });

  if (!tx.committed) {
    throw new Error('Move could not be placed. Ensure it is your turn and the column is open.');
  }
}

export async function restartConnectFour(roomCode: string): Promise<void> {
  const user = await ensureAnonymousAuth();
  const roomSnap = await get(ref(rtdb, `rooms/${roomCode}`));
  if (!roomSnap.exists()) throw new Error('Room no longer exists.');
  const room = roomSnap.val() as RoomData;
  const players = sortPlayersBySeat(room.players);
  if (players.length < 2) {
    throw new Error('Two players are required to start a rematch.');
  }
  if (!room.players?.[user.uid]) {
    throw new Error('You are not a member of this room.');
  }

  const gameStateRef = ref(rtdb, `rooms/${roomCode}/gameState`);
  const tx = await runTransaction(gameStateRef, (current: RoomGameState | null) => {
    if (!current || !current.c4 || current.phase !== 'finished') {
      return;
    }
    const prev = current.c4;
    const nextStarter = prev.startingUid === prev.redUid ? prev.yellowUid : prev.redUid;
    return {
      phase: 'playing',
      round: current.round + 1,
      startedAt: getServerNow(),
      c4: createInitialConnectFourState(prev.redUid, prev.yellowUid, prev.stats, nextStarter),
    };
  });

  if (!tx.committed) {
    throw new Error('Could not start Connect Four rematch.');
  }
}
