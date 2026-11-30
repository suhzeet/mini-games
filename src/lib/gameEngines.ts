import { QUIZ_QUESTIONS, QUIZ_QUESTIONS_BY_ID } from '../data/quizQuestions';
import {
  ConnectFourState,
  GameId,
  PlayerInfo,
  QuizAnswerSubmission,
  QuizBattleState,
  RoomGameState,
  RpsChoice,
  RpsOutcome,
  RpsState,
  SessionStats,
  TicTacToeState,
} from '../types/game';

export const TTT_WIN_LINES: number[][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export const RPS_ROUND_SECONDS = 15;
export const QUIZ_QUESTION_SECONDS = 15;
export const QUIZ_REVEAL_SECONDS = 5;
export const QUIZ_MATCH_LENGTH = 10;

export const C4_COLS = 7;
export const C4_ROWS = 6;

function emptyStatsMap(uids: string[]): Record<string, SessionStats> {
  const stats: Record<string, SessionStats> = {};
  for (const uid of uids) {
    stats[uid] = { wins: 0, losses: 0, draws: 0 };
  }
  return stats;
}

export function sortPlayersBySeat(playersRecord?: Record<string, PlayerInfo>): PlayerInfo[] {
  if (!playersRecord) return [];
  return Object.values(playersRecord).sort((a, b) => a.seatIndex - b.seatIndex);
}

// ==========================================
// 1. TIC TAC TOE ENGINE
// ==========================================

export function createInitialTicTacToeState(
  p1Uid: string,
  p2Uid: string,
  prevStats?: Record<string, SessionStats>,
  startingUid?: string
): TicTacToeState {
  const starter = startingUid || p1Uid;
  return {
    board: '---------',
    currentTurnUid: starter,
    playerXUid: p1Uid,
    playerOUid: p2Uid,
    startingUid: starter,
    winnerUid: null,
    winnerSymbol: null,
    winningLine: null,
    moveCount: 0,
    stats: prevStats || emptyStatsMap([p1Uid, p2Uid]),
  };
}

export function checkTicTacToeWinner(
  board: string
): { symbol: 'X' | 'O'; line: number[] } | null {
  for (const line of TTT_WIN_LINES) {
    const [a, b, c] = line;
    const ch = board[a];
    if ((ch === 'X' || ch === 'O') && ch === board[b] && ch === board[c]) {
      return { symbol: ch, line };
    }
  }
  return null;
}

export function applyTicTacToeMove(
  state: TicTacToeState,
  uid: string,
  cellIndex: number
): { nextState: TicTacToeState; finished: boolean } {
  if (cellIndex < 0 || cellIndex > 8 || !Number.isInteger(cellIndex)) {
    throw new Error('Invalid board cell.');
  }
  if (state.winnerSymbol !== null) {
    throw new Error('This round has already ended.');
  }
  if (state.currentTurnUid !== uid) {
    throw new Error('It is not your turn.');
  }
  if (state.board[cellIndex] !== '-') {
    throw new Error('That cell is already occupied.');
  }

  const symbol = uid === state.playerXUid ? 'X' : uid === state.playerOUid ? 'O' : null;
  if (!symbol) {
    throw new Error('Only active players in this match can make a move.');
  }

  const chars = state.board.split('');
  chars[cellIndex] = symbol;
  const nextBoard = chars.join('');
  const nextMoveCount = state.moveCount + 1;
  const win = checkTicTacToeWinner(nextBoard);
  const nextStats: Record<string, SessionStats> = {
    [state.playerXUid]: { ...(state.stats?.[state.playerXUid] ?? { wins: 0, losses: 0, draws: 0 }) },
    [state.playerOUid]: { ...(state.stats?.[state.playerOUid] ?? { wins: 0, losses: 0, draws: 0 }) },
  };

  if (win) {
    const winnerUid = win.symbol === 'X' ? state.playerXUid : state.playerOUid;
    const loserUid = winnerUid === state.playerXUid ? state.playerOUid : state.playerXUid;
    nextStats[winnerUid].wins += 1;
    nextStats[loserUid].losses += 1;
    return {
      finished: true,
      nextState: {
        ...state,
        board: nextBoard,
        moveCount: nextMoveCount,
        winnerUid,
        winnerSymbol: win.symbol,
        winningLine: win.line,
        stats: nextStats,
      },
    };
  }

  if (nextMoveCount >= 9) {
    nextStats[state.playerXUid].draws += 1;
    nextStats[state.playerOUid].draws += 1;
    return {
      finished: true,
      nextState: {
        ...state,
        board: nextBoard,
        moveCount: nextMoveCount,
        winnerUid: null,
        winnerSymbol: 'draw',
        winningLine: null,
        stats: nextStats,
      },
    };
  }

  const nextTurnUid = uid === state.playerXUid ? state.playerOUid : state.playerXUid;
  return {
    finished: false,
    nextState: {
      ...state,
      board: nextBoard,
      moveCount: nextMoveCount,
      currentTurnUid: nextTurnUid,
      stats: nextStats,
    },
  };
}

// ==========================================
// 2. ROCK PAPER SCISSORS ENGINE
// ==========================================

export function generateRpsSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function computeRpsCommitHash(
  round: number,
  choice: RpsChoice,
  salt: string
): Promise<string> {
  const payload = new TextEncoder().encode(`${round}:${choice}:${salt}`);
  const digest = await crypto.subtle.digest('SHA-256', payload);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function createInitialRpsState(
  p1Uid: string,
  p2Uid: string,
  prevStats?: Record<string, SessionStats>
): RpsState {
  return {
    p1Uid,
    p2Uid,
    deadlineAt: Date.now() + RPS_ROUND_SECONDS * 1000,
    commits: {},
    reveals: {},
    outcome: null,
    stats: prevStats || emptyStatsMap([p1Uid, p2Uid]),
  };
}

export function resolveRpsChoices(
  p1Uid: string,
  p2Uid: string,
  p1Choice: RpsChoice | 'timeout',
  p2Choice: RpsChoice | 'timeout'
): RpsOutcome {
  if (p1Choice === 'timeout' && p2Choice === 'timeout') {
    return {
      winnerUid: null,
      resultType: 'double_timeout',
      p1Choice,
      p2Choice,
      reason: 'Both players ran out of time before locking a choice.',
    };
  }
  if (p1Choice === 'timeout') {
    return {
      winnerUid: p2Uid,
      resultType: 'timeout_win',
      p1Choice,
      p2Choice,
      reason: 'Opponent did not choose before the timer ended.',
    };
  }
  if (p2Choice === 'timeout') {
    return {
      winnerUid: p1Uid,
      resultType: 'timeout_win',
      p1Choice,
      p2Choice,
      reason: 'Opponent did not choose before the timer ended.',
    };
  }

  if (p1Choice === p2Choice) {
    return {
      winnerUid: null,
      resultType: 'draw',
      p1Choice,
      p2Choice,
      reason: `Both players chose ${p1Choice}.`,
    };
  }

  const p1Wins =
    (p1Choice === 'rock' && p2Choice === 'scissors') ||
    (p1Choice === 'paper' && p2Choice === 'rock') ||
    (p1Choice === 'scissors' && p2Choice === 'paper');

  if (p1Wins) {
    return {
      winnerUid: p1Uid,
      resultType: 'win',
      p1Choice,
      p2Choice,
      reason: `${capitalize(p1Choice)} beats ${p2Choice}!`,
    };
  }

  return {
    winnerUid: p2Uid,
    resultType: 'win',
    p1Choice,
    p2Choice,
    reason: `${capitalize(p2Choice)} beats ${p1Choice}!`,
  };
}

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

// ==========================================
// 3. QUIZ BATTLE ENGINE
// ==========================================

export function selectQuizQuestionIds(count: number = QUIZ_MATCH_LENGTH): string[] {
  const pool = [...QUIZ_QUESTIONS];
  // Fisher-Yates shuffle using crypto randomness
  for (let i = pool.length - 1; i > 0; i--) {
    const rand = new Uint32Array(1);
    crypto.getRandomValues(rand);
    const j = rand[0] % (i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count).map((q) => q.id);
}

export function createInitialQuizState(playerUids: string[]): QuizBattleState {
  const scores: Record<string, number> = {};
  for (const uid of playerUids) {
    scores[uid] = 0;
  }
  return {
    questionIds: selectQuizQuestionIds(QUIZ_MATCH_LENGTH),
    currentIndex: 0,
    questionDeadlineAt: Date.now() + QUIZ_QUESTION_SECONDS * 1000,
    revealDeadlineAt: 0,
    answers: {},
    scores,
  };
}

export function computeDeterministicQuizScores(
  questionIds: string[],
  maxIndexInclusive: number,
  answers: Record<string, Record<string, QuizAnswerSubmission>> | undefined,
  playerUids: string[]
): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const uid of playerUids) {
    scores[uid] = 0;
  }

  const limit = Math.min(maxIndexInclusive, questionIds.length - 1);
  for (let i = 0; i <= limit; i++) {
    const q = QUIZ_QUESTIONS_BY_ID[questionIds[i]];
    if (!q) continue;
    const qAnswers = answers?.[String(i)];
    if (!qAnswers) continue;
    for (const [uid, sub] of Object.entries(qAnswers)) {
      if (sub.selectedIndex === q.correctIndex) {
        scores[uid] = (scores[uid] ?? 0) + 10;
      }
    }
  }
  return scores;
}

// ==========================================
// 4. CONNECT FOUR ENGINE
// ==========================================

export function createInitialConnectFourState(
  redUid: string,
  yellowUid: string,
  prevStats?: Record<string, SessionStats>,
  startingUid?: string
): ConnectFourState {
  const starter = startingUid || redUid;
  return {
    board: '.'.repeat(C4_COLS * C4_ROWS),
    currentTurnUid: starter,
    redUid,
    yellowUid,
    startingUid: starter,
    lastMove: null,
    winnerUid: null,
    winnerColor: null,
    winningCells: null,
    moveCount: 0,
    stats: prevStats || emptyStatsMap([redUid, yellowUid]),
  };
}

export function findAvailableConnectFourRow(board: string, col: number): number {
  if (col < 0 || col >= C4_COLS || !Number.isInteger(col)) return -1;
  for (let row = C4_ROWS - 1; row >= 0; row--) {
    if (board[row * C4_COLS + col] === '.') {
      return row;
    }
  }
  return -1;
}

export function checkConnectFourWinner(
  board: string
): { color: 'R' | 'Y'; cells: number[] } | null {
  const directions: Array<[number, number]> = [
    [0, 1], // horizontal
    [1, 0], // vertical
    [1, 1], // diagonal descending
    [-1, 1], // diagonal ascending
  ];

  for (let row = 0; row < C4_ROWS; row++) {
    for (let col = 0; col < C4_COLS; col++) {
      const ch = board[row * C4_COLS + col];
      if (ch !== 'R' && ch !== 'Y') continue;

      for (const [dr, dc] of directions) {
        const cells = [row * C4_COLS + col];
        let matched = true;
        for (let step = 1; step < 4; step++) {
          const nr = row + dr * step;
          const nc = col + dc * step;
          if (nr < 0 || nr >= C4_ROWS || nc < 0 || nc >= C4_COLS) {
            matched = false;
            break;
          }
          const idx = nr * C4_COLS + nc;
          if (board[idx] !== ch) {
            matched = false;
            break;
          }
          cells.push(idx);
        }
        if (matched) {
          return { color: ch, cells };
        }
      }
    }
  }
  return null;
}

export function applyConnectFourMove(
  state: ConnectFourState,
  uid: string,
  col: number
): { nextState: ConnectFourState; finished: boolean } {
  if (state.winnerColor !== null) {
    throw new Error('This round has already ended.');
  }
  if (state.currentTurnUid !== uid) {
    throw new Error('It is not your turn.');
  }

  const row = findAvailableConnectFourRow(state.board, col);
  if (row === -1) {
    throw new Error('That column is full. Choose another column.');
  }

  const color: 'R' | 'Y' | null =
    uid === state.redUid ? 'R' : uid === state.yellowUid ? 'Y' : null;
  if (!color) {
    throw new Error('Only active players in this match can drop a disc.');
  }

  const chars = state.board.split('');
  chars[row * C4_COLS + col] = color;
  const nextBoard = chars.join('');
  const nextMoveCount = state.moveCount + 1;
  const win = checkConnectFourWinner(nextBoard);
  const nextStats: Record<string, SessionStats> = {
    [state.redUid]: { ...(state.stats?.[state.redUid] ?? { wins: 0, losses: 0, draws: 0 }) },
    [state.yellowUid]: { ...(state.stats?.[state.yellowUid] ?? { wins: 0, losses: 0, draws: 0 }) },
  };

  if (win) {
    const winnerUid = win.color === 'R' ? state.redUid : state.yellowUid;
    const loserUid = winnerUid === state.redUid ? state.yellowUid : state.redUid;
    nextStats[winnerUid].wins += 1;
    nextStats[loserUid].losses += 1;
    return {
      finished: true,
      nextState: {
        ...state,
        board: nextBoard,
        lastMove: { row, col, color },
        moveCount: nextMoveCount,
        winnerUid,
        winnerColor: win.color,
        winningCells: win.cells,
        stats: nextStats,
      },
    };
  }

  if (nextMoveCount >= C4_COLS * C4_ROWS) {
    nextStats[state.redUid].draws += 1;
    nextStats[state.yellowUid].draws += 1;
    return {
      finished: true,
      nextState: {
        ...state,
        board: nextBoard,
        lastMove: { row, col, color },
        moveCount: nextMoveCount,
        winnerUid: null,
        winnerColor: 'draw',
        winningCells: null,
        stats: nextStats,
      },
    };
  }

  const nextTurnUid = uid === state.redUid ? state.yellowUid : state.redUid;
  return {
    finished: false,
    nextState: {
      ...state,
      board: nextBoard,
      lastMove: { row, col, color },
      moveCount: nextMoveCount,
      currentTurnUid: nextTurnUid,
      stats: nextStats,
    },
  };
}

// ==========================================
// INITIAL ROOM GAMESTATE FACTORY
// ==========================================

export function createInitialRoomGameState(
  gameType: GameId,
  players: PlayerInfo[]
): RoomGameState {
  const sorted = [...players].sort((a, b) => a.seatIndex - b.seatIndex);
  const now = Date.now();

  if (gameType === 'tic-tac-toe') {
    const p1 = sorted[0].uid;
    const p2 = sorted[1].uid;
    return {
      phase: 'playing',
      round: 1,
      startedAt: now,
      ttt: createInitialTicTacToeState(p1, p2),
    };
  }

  if (gameType === 'rock-paper-scissors') {
    const p1 = sorted[0].uid;
    const p2 = sorted[1].uid;
    return {
      phase: 'choosing',
      round: 1,
      startedAt: now,
      rps: createInitialRpsState(p1, p2),
    };
  }

  if (gameType === 'quiz-battle') {
    return {
      phase: 'question',
      round: 1,
      startedAt: now,
      quiz: createInitialQuizState(sorted.map((p) => p.uid)),
    };
  }

  // connect-four
  const p1 = sorted[0].uid;
  const p2 = sorted[1].uid;
  return {
    phase: 'playing',
    round: 1,
    startedAt: now,
    c4: createInitialConnectFourState(p1, p2),
  };
}
