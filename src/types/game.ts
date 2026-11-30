export type GameId =
  | 'tic-tac-toe'
  | 'rock-paper-scissors'
  | 'quiz-battle'
  | 'connect-four';

export type RoomStatus = 'waiting' | 'playing' | 'finished';

export type AppView = 'home' | 'create' | 'join' | 'waiting' | 'playing';

export interface GameCatalogItem {
  id: GameId;
  title: string;
  minPlayers: number;
  maxPlayers: number;
  playerLabel: string;
  category: string;
  description: string;
  image: string;
  status: 'coming_soon' | 'playable';
  accentColor: 'cyan' | 'indigo' | 'violet' | 'blue';
}

export interface PlayerInfo {
  uid: string;
  name: string;
  seatIndex: number;
  isHost: boolean;
  connected: boolean;
  joinedAt: number;
  lastSeen: number;
  score: number;
}

export interface SessionStats {
  wins: number;
  losses: number;
  draws: number;
}

export interface TicTacToeState {
  board: string; // 9 chars: '-', 'X', 'O'
  currentTurnUid: string;
  playerXUid: string;
  playerOUid: string;
  startingUid: string;
  winnerUid: string | null;
  winnerSymbol: 'X' | 'O' | 'draw' | null;
  winningLine: number[] | null;
  moveCount: number;
  stats: Record<string, SessionStats>;
}

export type RpsChoice = 'rock' | 'paper' | 'scissors';

export interface RpsCommit {
  hash: string;
  committedAt: number;
}

export interface RpsReveal {
  choice: RpsChoice;
  salt: string;
}

export interface RpsOutcome {
  winnerUid: string | null;
  resultType: 'win' | 'draw' | 'timeout_win' | 'double_timeout';
  p1Choice: RpsChoice | 'timeout';
  p2Choice: RpsChoice | 'timeout';
  reason: string;
}

export interface RpsState {
  p1Uid: string;
  p2Uid: string;
  deadlineAt: number;
  commits?: Record<string, RpsCommit>;
  reveals?: Record<string, RpsReveal>;
  outcome?: RpsOutcome | null;
  stats: Record<string, SessionStats>;
}

export type QuizCategory =
  | 'General Knowledge'
  | 'Science'
  | 'Technology'
  | 'Geography'
  | 'History'
  | 'Sports'
  | 'Mathematics'
  | 'Entertainment';

export type QuizDifficulty = 'easy' | 'medium' | 'hard';

export interface QuizQuestion {
  id: string;
  category: QuizCategory;
  difficulty: QuizDifficulty;
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export interface QuizAnswerSubmission {
  selectedIndex: number;
  answeredAt: number;
}

export interface QuizBattleState {
  questionIds: string[];
  currentIndex: number;
  questionDeadlineAt: number;
  revealDeadlineAt: number;
  answers?: Record<string, Record<string, QuizAnswerSubmission>>;
  scores: Record<string, number>;
}

export interface ConnectFourLastMove {
  row: number;
  col: number;
  color: 'R' | 'Y';
}

export interface ConnectFourState {
  board: string; // 42 chars: '.', 'R', 'Y'
  currentTurnUid: string;
  redUid: string;
  yellowUid: string;
  startingUid: string;
  lastMove?: ConnectFourLastMove | null;
  winnerUid: string | null;
  winnerColor: 'R' | 'Y' | 'draw' | null;
  winningCells: number[] | null;
  moveCount: number;
  stats: Record<string, SessionStats>;
}

export interface RoomGameState {
  phase: string;
  round: number;
  startedAt: number;
  ttt?: TicTacToeState;
  rps?: RpsState;
  quiz?: QuizBattleState;
  c4?: ConnectFourState;
}

export interface RoomData {
  code: string;
  hostId: string;
  gameType: GameId;
  maxPlayers: number;
  status: RoomStatus;
  createdAt: number;
  updatedAt: number;
  seats?: Record<string, string>;
  players?: Record<string, PlayerInfo>;
  gameState: RoomGameState;
}

export interface FirebaseSetupIssue {
  code:
    | 'anonymous-auth-disabled'
    | 'firestore-unavailable'
    | 'permission-denied'
    | 'unknown';
  title: string;
  message: string;
}
