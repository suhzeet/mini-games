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

export interface RoomGameState {
  phase: string;
  round: number;
  startedAt: number;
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
    | 'rtdb-unavailable'
    | 'permission-denied'
    | 'unknown';
  title: string;
  message: string;
}
