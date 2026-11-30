import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { db, ensureAnonymousAuth, getServerNow } from './firebase';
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
} from './gameEngines';
import {
  FirestoreGameSessionDoc,
  FirestoreRoomDoc,
  FirestoreSubmissionDoc,
} from './roomService';
import { QuizAnswerSubmission, RpsChoice } from '../types/game';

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
  const sessionRef = doc(db, 'rooms', roomCode, 'sessions', 'current');

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(sessionRef);
    if (!snap.exists()) {
      throw new Error('Game session not found.');
    }
    const current = snap.data() as FirestoreGameSessionDoc;
    if (current.gameType !== 'tic-tac-toe' || !current.ttt || current.phase !== 'playing') {
      throw new Error('Move could not be applied right now.');
    }

    const { nextState, finished } = applyTicTacToeMove(current.ttt, user.uid, cellIndex);
    tx.update(sessionRef, {
      phase: finished ? 'finished' : 'playing',
      ttt: nextState,
      updatedAt: serverTimestamp(),
    });

    if (finished) {
      const resultId = `ttt_${current.startedAt}_r${current.round}`;
      tx.set(doc(db, 'rooms', roomCode, 'results', resultId), {
        gameType: 'tic-tac-toe',
        round: current.round,
        winnerUid: nextState.winnerUid,
        resultType: nextState.winnerSymbol === 'draw' ? 'draw' : 'win',
        scores: {
          [nextState.playerXUid]: nextState.stats[nextState.playerXUid]?.wins ?? 0,
          [nextState.playerOUid]: nextState.stats[nextState.playerOUid]?.wins ?? 0,
        },
        recordedAt: serverTimestamp(),
      });
    }
  });
}

export async function restartTicTacToe(roomCode: string): Promise<void> {
  const user = await ensureAnonymousAuth();
  const roomRef = doc(db, 'rooms', roomCode);
  const sessionRef = doc(db, 'rooms', roomCode, 'sessions', 'current');

  await runTransaction(db, async (tx) => {
    const [roomSnap, sessionSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(sessionRef),
    ]);
    if (!roomSnap.exists()) throw new Error('Room no longer exists.');
    const room = roomSnap.data() as FirestoreRoomDoc;
    if (!room.memberUids?.[user.uid]) {
      throw new Error('You are not a member of this room.');
    }
    if (Object.keys(room.memberUids || {}).length < 2) {
      throw new Error('Two players are required to start a rematch.');
    }
    if (!sessionSnap.exists()) {
      throw new Error('Could not start rematch right now.');
    }
    const current = sessionSnap.data() as FirestoreGameSessionDoc;
    if (!current.ttt || current.phase !== 'finished') {
      throw new Error('Could not start rematch right now.');
    }

    const prev = current.ttt;
    const p1 = prev.playerXUid;
    const p2 = prev.playerOUid;
    const nextStarter = prev.startingUid === p1 ? p2 : p1;
    const nextStartedAt = Math.max(getServerNow(), current.startedAt + 1);

    tx.update(sessionRef, {
      phase: 'playing',
      round: current.round + 1,
      startedAt: nextStartedAt,
      ttt: createInitialTicTacToeState(p1, p2, prev.stats, nextStarter),
      updatedAt: serverTimestamp(),
    });
  });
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
  const salt = generateRpsSalt();
  const hash = await computeRpsCommitHash(round, choice, salt);

  const roomRef = doc(db, 'rooms', roomCode);
  const sessionRef = doc(db, 'rooms', roomCode, 'sessions', 'current');

  await runTransaction(db, async (tx) => {
    const [roomSnap, sessionSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(sessionRef),
    ]);
    if (!roomSnap.exists() || !sessionSnap.exists()) {
      throw new Error('Room session not found.');
    }

    const room = roomSnap.data() as FirestoreRoomDoc;
    const session = sessionSnap.data() as FirestoreGameSessionDoc;
    if (
      session.gameType !== 'rock-paper-scissors' ||
      session.phase !== 'choosing' ||
      session.round !== round
    ) {
      throw new Error('This round is no longer accepting choices.');
    }

    const commitId = `rps_commit_${session.startedAt}_${round}_${user.uid}`;
    const commitRef = doc(db, 'rooms', roomCode, 'submissions', commitId);
    const commitSnap = await tx.get(commitRef);
    if (commitSnap.exists()) {
      throw new Error('Your choice for this round is already locked.');
    }

    const allowedUids = Object.keys(room.memberUids || {});
    tx.set(commitRef, {
      type: 'rps_commit',
      uid: user.uid,
      allowedUids,
      round,
      matchStartedAt: session.startedAt,
      hash,
      submittedAt: serverTimestamp(),
    });
  });

  saveStoredRpsSecret(roomCode, user.uid, { round, choice, salt });
}

export async function revealRpsChoice(roomCode: string, round: number): Promise<void> {
  const user = await ensureAnonymousAuth();
  const secret = getStoredRpsSecret(roomCode, round, user.uid);
  if (!secret) return;

  const roomRef = doc(db, 'rooms', roomCode);
  const sessionRef = doc(db, 'rooms', roomCode, 'sessions', 'current');

  await runTransaction(db, async (tx) => {
    const [roomSnap, sessionSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(sessionRef),
    ]);
    if (!roomSnap.exists() || !sessionSnap.exists()) return;

    const room = roomSnap.data() as FirestoreRoomDoc;
    const session = sessionSnap.data() as FirestoreGameSessionDoc;
    if (
      session.gameType !== 'rock-paper-scissors' ||
      session.phase !== 'choosing' ||
      session.round !== round
    ) {
      return;
    }

    const commitRef = doc(
      db,
      'rooms',
      roomCode,
      'submissions',
      `rps_commit_${session.startedAt}_${round}_${user.uid}`
    );
    const revealRef = doc(
      db,
      'rooms',
      roomCode,
      'submissions',
      `rps_reveal_${session.startedAt}_${round}_${user.uid}`
    );
    const [commitSnap, revealSnap] = await Promise.all([
      tx.get(commitRef),
      tx.get(revealRef),
    ]);
    if (!commitSnap.exists() || revealSnap.exists()) return;

    tx.set(revealRef, {
      type: 'rps_reveal',
      uid: user.uid,
      allowedUids: Object.keys(room.memberUids || {}),
      round,
      matchStartedAt: session.startedAt,
      choice: secret.choice,
      salt: secret.salt,
      submittedAt: serverTimestamp(),
    });
  });
}

export async function resolveRpsRound(roomCode: string): Promise<void> {
  await ensureAnonymousAuth();
  const sessionRef = doc(db, 'rooms', roomCode, 'sessions', 'current');
  const sessionSnap = await getDoc(sessionRef);
  if (!sessionSnap.exists()) return;

  const current = sessionSnap.data() as FirestoreGameSessionDoc;
  if (!current.rps || current.phase === 'finished') return;

  const rps = current.rps;
  const { p1Uid, p2Uid } = rps;
  const round = current.round;
  const startedAt = current.startedAt;

  const [c1Snap, c2Snap, r1Snap, r2Snap] = await Promise.all([
    getDoc(doc(db, 'rooms', roomCode, 'submissions', `rps_commit_${startedAt}_${round}_${p1Uid}`)),
    getDoc(doc(db, 'rooms', roomCode, 'submissions', `rps_commit_${startedAt}_${round}_${p2Uid}`)),
    getDoc(doc(db, 'rooms', roomCode, 'submissions', `rps_reveal_${startedAt}_${round}_${p1Uid}`)),
    getDoc(doc(db, 'rooms', roomCode, 'submissions', `rps_reveal_${startedAt}_${round}_${p2Uid}`)),
  ]);

  const c1 = c1Snap.exists() ? (c1Snap.data() as FirestoreSubmissionDoc) : null;
  const c2 = c2Snap.exists() ? (c2Snap.data() as FirestoreSubmissionDoc) : null;
  const r1 = r1Snap.exists() ? (r1Snap.data() as FirestoreSubmissionDoc) : null;
  const r2 = r2Snap.exists() ? (r2Snap.data() as FirestoreSubmissionDoc) : null;

  const now = getServerNow();
  const bothRevealed = Boolean(r1 && r2);
  const timedOut = now >= rps.deadlineAt + 800;

  if (!bothRevealed && !timedOut) return;

  let p1Choice: RpsChoice | 'timeout' = 'timeout';
  let p2Choice: RpsChoice | 'timeout' = 'timeout';

  if (r1?.choice && r1?.salt && c1?.hash) {
    const expected = await computeRpsCommitHash(round, r1.choice, r1.salt);
    if (expected === c1.hash) {
      p1Choice = r1.choice;
    }
  }

  if (r2?.choice && r2?.salt && c2?.hash) {
    const expected = await computeRpsCommitHash(round, r2.choice, r2.salt);
    if (expected === c2.hash) {
      p2Choice = r2.choice;
    }
  }

  // If both committed before timeout, wait briefly for reveal writes to settle
  if (!bothRevealed && c1 && c2 && now < rps.deadlineAt + 3500) {
    return;
  }

  const outcome = resolveRpsChoices(p1Uid, p2Uid, p1Choice, p2Choice);

  await runTransaction(db, async (tx) => {
    const liveSnap = await tx.get(sessionRef);
    if (!liveSnap.exists()) return;
    const live = liveSnap.data() as FirestoreGameSessionDoc;
    if (
      !live.rps ||
      live.phase === 'finished' ||
      live.round !== round ||
      live.startedAt !== startedAt
    ) {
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

    tx.update(sessionRef, {
      phase: 'finished',
      rps: {
        ...live.rps,
        outcome,
        stats,
      },
      updatedAt: serverTimestamp(),
    });

    const resultId = `rps_${startedAt}_r${round}`;
    tx.set(doc(db, 'rooms', roomCode, 'results', resultId), {
      gameType: 'rock-paper-scissors',
      round,
      winnerUid: outcome.winnerUid,
      resultType: outcome.resultType,
      scores: {
        [p1Uid]: stats[p1Uid].wins,
        [p2Uid]: stats[p2Uid].wins,
      },
      recordedAt: serverTimestamp(),
    });
  });
}

export async function restartRpsRound(roomCode: string): Promise<void> {
  const user = await ensureAnonymousAuth();
  const roomRef = doc(db, 'rooms', roomCode);
  const sessionRef = doc(db, 'rooms', roomCode, 'sessions', 'current');

  await runTransaction(db, async (tx) => {
    const [roomSnap, sessionSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(sessionRef),
    ]);
    if (!roomSnap.exists()) throw new Error('Room no longer exists.');
    const room = roomSnap.data() as FirestoreRoomDoc;
    if (!room.memberUids?.[user.uid]) throw new Error('You are not a member of this room.');

    if (!sessionSnap.exists()) throw new Error('Could not start next round.');
    const current = sessionSnap.data() as FirestoreGameSessionDoc;
    if (!current.rps || current.phase !== 'finished') {
      throw new Error('Could not start next round.');
    }

    const prev = current.rps;
    const nextStartedAt = Math.max(getServerNow(), current.startedAt + 1);
    const freshRps = createInitialRpsState(prev.p1Uid, prev.p2Uid, prev.stats);

    tx.update(sessionRef, {
      phase: 'choosing',
      round: current.round + 1,
      startedAt: nextStartedAt,
      rps: {
        p1Uid: freshRps.p1Uid,
        p2Uid: freshRps.p2Uid,
        deadlineAt: nextStartedAt + RPS_ROUND_SECONDS * 1000,
        outcome: null,
        stats: freshRps.stats,
      },
      updatedAt: serverTimestamp(),
    });
  });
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
  const roomRef = doc(db, 'rooms', roomCode);
  const sessionRef = doc(db, 'rooms', roomCode, 'sessions', 'current');

  await runTransaction(db, async (tx) => {
    const [roomSnap, sessionSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(sessionRef),
    ]);
    if (!roomSnap.exists() || !sessionSnap.exists()) {
      throw new Error('Quiz session not found.');
    }
    const room = roomSnap.data() as FirestoreRoomDoc;
    const session = sessionSnap.data() as FirestoreGameSessionDoc;
    if (
      session.gameType !== 'quiz-battle' ||
      session.phase !== 'question' ||
      !session.quiz ||
      session.quiz.currentIndex !== questionIndex
    ) {
      throw new Error('This question is no longer accepting answers.');
    }

    const answerId = `quiz_${session.startedAt}_${questionIndex}_${user.uid}`;
    const answerRef = doc(db, 'rooms', roomCode, 'submissions', answerId);
    const answerSnap = await tx.get(answerRef);
    if (answerSnap.exists()) {
      throw new Error('You have already submitted an answer for this question.');
    }

    tx.set(answerRef, {
      type: 'quiz_answer',
      uid: user.uid,
      allowedUids: Object.keys(room.memberUids || {}),
      round: session.round,
      matchStartedAt: session.startedAt,
      qIdx: questionIndex,
      selectedIndex,
      answeredAt: getServerNow(),
      submittedAt: serverTimestamp(),
    });
  });
}

export async function advanceQuizPhase(
  roomCode: string,
  forceRevealAdvance = false
): Promise<void> {
  const user = await ensureAnonymousAuth();
  const roomRef = doc(db, 'rooms', roomCode);
  const sessionRef = doc(db, 'rooms', roomCode, 'sessions', 'current');

  const [roomSnap, sessionSnap, subSnaps] = await Promise.all([
    getDoc(roomRef),
    getDoc(sessionRef),
    getDocs(
      query(
        collection(db, 'rooms', roomCode, 'submissions'),
        where('allowedUids', 'array-contains', user.uid)
      )
    ),
  ]);

  if (!roomSnap.exists() || !sessionSnap.exists()) return;
  const room = roomSnap.data() as FirestoreRoomDoc;
  const preSession = sessionSnap.data() as FirestoreGameSessionDoc;
  if (!preSession.quiz) return;

  const activePlayerUids = Object.keys(room.memberUids || {});
  const answersByQIdx: Record<string, Record<string, QuizAnswerSubmission>> = {};
  for (const d of subSnaps.docs) {
    const sub = d.data() as FirestoreSubmissionDoc;
    if (
      sub.type === 'quiz_answer' &&
      sub.matchStartedAt === preSession.startedAt &&
      typeof sub.qIdx === 'number' &&
      typeof sub.selectedIndex === 'number'
    ) {
      const key = String(sub.qIdx);
      if (!answersByQIdx[key]) answersByQIdx[key] = {};
      answersByQIdx[key][sub.uid] = {
        selectedIndex: sub.selectedIndex,
        answeredAt: sub.answeredAt ?? Date.now(),
      };
    }
  }

  await runTransaction(db, async (tx) => {
    const liveSnap = await tx.get(sessionRef);
    if (!liveSnap.exists()) return;
    const current = liveSnap.data() as FirestoreGameSessionDoc;
    if (!current.quiz || current.startedAt !== preSession.startedAt) return;

    const quiz = current.quiz;
    const now = getServerNow();
    const idx = quiz.currentIndex;

    if (current.phase === 'question') {
      const qAnswers = answersByQIdx[String(idx)] || {};
      const allAnswered =
        activePlayerUids.length > 0 && activePlayerUids.every((uid) => Boolean(qAnswers[uid]));
      const timedOut = now >= quiz.questionDeadlineAt;

      if (!allAnswered && !timedOut) return;

      const allScoreUids = Array.from(
        new Set([...activePlayerUids, ...Object.keys(quiz.scores || {})])
      );
      const nextScores = computeDeterministicQuizScores(
        quiz.questionIds,
        idx,
        answersByQIdx,
        allScoreUids
      );

      tx.update(sessionRef, {
        phase: 'reveal',
        quiz: {
          ...quiz,
          scores: nextScores,
          revealDeadlineAt: now + QUIZ_REVEAL_SECONDS * 1000,
        },
        updatedAt: serverTimestamp(),
      });
      return;
    }

    if (current.phase === 'reveal') {
      if (!forceRevealAdvance && now < quiz.revealDeadlineAt) return;

      if (idx + 1 >= quiz.questionIds.length || idx + 1 >= QUIZ_MATCH_LENGTH) {
        tx.update(sessionRef, {
          phase: 'leaderboard',
          updatedAt: serverTimestamp(),
        });

        const sortedEntries = Object.entries(quiz.scores || {}).sort((a, b) => b[1] - a[1]);
        const topScore = sortedEntries[0]?.[1] ?? 0;
        const leaders = sortedEntries.filter(([, score]) => score === topScore);
        const winnerUid = leaders.length === 1 && topScore > 0 ? leaders[0][0] : null;

        tx.set(doc(db, 'rooms', roomCode, 'results', `quiz_${current.startedAt}`), {
          gameType: 'quiz-battle',
          round: current.round,
          winnerUid,
          resultType: winnerUid ? 'win' : 'draw',
          scores: quiz.scores || {},
          recordedAt: serverTimestamp(),
        });
        return;
      }

      const nextIndex = idx + 1;
      tx.update(sessionRef, {
        phase: 'question',
        round: nextIndex + 1,
        quiz: {
          ...quiz,
          currentIndex: nextIndex,
          questionDeadlineAt: now + QUIZ_QUESTION_SECONDS * 1000,
          revealDeadlineAt: 0,
        },
        updatedAt: serverTimestamp(),
      });
    }
  });
}

export async function restartQuizBattle(roomCode: string): Promise<void> {
  const user = await ensureAnonymousAuth();
  const roomRef = doc(db, 'rooms', roomCode);
  const sessionRef = doc(db, 'rooms', roomCode, 'sessions', 'current');

  await runTransaction(db, async (tx) => {
    const [roomSnap, sessionSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(sessionRef),
    ]);
    if (!roomSnap.exists()) throw new Error('Room no longer exists.');
    const room = roomSnap.data() as FirestoreRoomDoc;
    if (room.hostId !== user.uid) {
      throw new Error('Only the room host can start a new Quiz Battle match.');
    }

    const memberUids = Object.keys(room.memberUids || {});
    if (memberUids.length < 2) {
      throw new Error('At least 2 players are required to play Quiz Battle.');
    }

    if (!sessionSnap.exists()) throw new Error('Could not restart Quiz Battle.');
    const current = sessionSnap.data() as FirestoreGameSessionDoc;
    if (current.phase !== 'leaderboard') {
      throw new Error('Could not restart Quiz Battle.');
    }

    const nextStartedAt = Math.max(getServerNow(), current.startedAt + 1);
    const freshQuiz = createInitialQuizState(memberUids);

    tx.update(sessionRef, {
      phase: 'question',
      round: current.round + 1,
      startedAt: nextStartedAt,
      quiz: {
        questionIds: freshQuiz.questionIds,
        currentIndex: freshQuiz.currentIndex,
        questionDeadlineAt: nextStartedAt + QUIZ_QUESTION_SECONDS * 1000,
        revealDeadlineAt: 0,
        scores: freshQuiz.scores,
      },
      updatedAt: serverTimestamp(),
    });
  });
}

// ==========================================
// 4. CONNECT FOUR ACTIONS
// ==========================================

export async function makeConnectFourMove(roomCode: string, col: number): Promise<void> {
  const user = await ensureAnonymousAuth();
  const sessionRef = doc(db, 'rooms', roomCode, 'sessions', 'current');

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(sessionRef);
    if (!snap.exists()) {
      throw new Error('Game session not found.');
    }
    const current = snap.data() as FirestoreGameSessionDoc;
    if (current.gameType !== 'connect-four' || !current.c4 || current.phase !== 'playing') {
      throw new Error('Move could not be placed right now.');
    }

    const { nextState, finished } = applyConnectFourMove(current.c4, user.uid, col);
    tx.update(sessionRef, {
      phase: finished ? 'finished' : 'playing',
      c4: nextState,
      updatedAt: serverTimestamp(),
    });

    if (finished) {
      const resultId = `c4_${current.startedAt}_r${current.round}`;
      tx.set(doc(db, 'rooms', roomCode, 'results', resultId), {
        gameType: 'connect-four',
        round: current.round,
        winnerUid: nextState.winnerUid,
        resultType: nextState.winnerColor === 'draw' ? 'draw' : 'win',
        scores: {
          [nextState.redUid]: nextState.stats[nextState.redUid]?.wins ?? 0,
          [nextState.yellowUid]: nextState.stats[nextState.yellowUid]?.wins ?? 0,
        },
        recordedAt: serverTimestamp(),
      });
    }
  });
}

export async function restartConnectFour(roomCode: string): Promise<void> {
  const user = await ensureAnonymousAuth();
  const roomRef = doc(db, 'rooms', roomCode);
  const sessionRef = doc(db, 'rooms', roomCode, 'sessions', 'current');

  await runTransaction(db, async (tx) => {
    const [roomSnap, sessionSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(sessionRef),
    ]);
    if (!roomSnap.exists()) throw new Error('Room no longer exists.');
    const room = roomSnap.data() as FirestoreRoomDoc;
    if (!room.memberUids?.[user.uid]) {
      throw new Error('You are not a member of this room.');
    }
    if (Object.keys(room.memberUids || {}).length < 2) {
      throw new Error('Two players are required to start a rematch.');
    }

    if (!sessionSnap.exists()) throw new Error('Could not start Connect Four rematch.');
    const current = sessionSnap.data() as FirestoreGameSessionDoc;
    if (!current.c4 || current.phase !== 'finished') {
      throw new Error('Could not start Connect Four rematch.');
    }

    const prev = current.c4;
    const nextStarter = prev.startingUid === prev.redUid ? prev.yellowUid : prev.redUid;
    const nextStartedAt = Math.max(getServerNow(), current.startedAt + 1);

    tx.update(sessionRef, {
      phase: 'playing',
      round: current.round + 1,
      startedAt: nextStartedAt,
      c4: createInitialConnectFourState(prev.redUid, prev.yellowUid, prev.stats, nextStarter),
      updatedAt: serverTimestamp(),
    });
  });
}
