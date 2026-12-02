import { GameCatalogItem, GameId } from '../types/game';

export const HERO_ARTWORK = '/src/assets/images/hero_game_night_1796035005864.jpg';

export const GAMES_CATALOG: GameCatalogItem[] = [
  {
    id: 'tic-tac-toe',
    title: 'Tic Tac Toe',
    minPlayers: 2,
    maxPlayers: 2,
    playerLabel: '2 players',
    category: '3×3 Grid',
    description:
      'Take turns placing X and O on a 3×3 board. Line up three marks horizontally, vertically, or diagonally to win.',
    image: '/src/assets/images/game_tic_tac_toe_1796035005582.jpg',
    status: 'playable',
    accentColor: 'cyan',
  },
  {
    id: 'rock-paper-scissors',
    title: 'Rock Paper Scissors',
    minPlayers: 2,
    maxPlayers: 2,
    playerLabel: '2 players',
    category: '15s Secret Lock',
    description:
      'Pick Rock, Paper, or Scissors before the 15-second timer ends. Choices stay hidden until both players lock in.',
    image: '/src/assets/images/game_rock_paper_scissors_1796035005585.jpg',
    status: 'playable',
    accentColor: 'blue',
  },
  {
    id: 'quiz-battle',
    title: 'Quiz Battle',
    minPlayers: 2,
    maxPlayers: 4,
    playerLabel: '2–4 players',
    category: '10 Questions',
    description:
      'Race through 10 timed trivia questions across 8 topics. Earn 10 points per correct answer to lead the room.',
    image: '/src/assets/images/game_quiz_battle_1796035007446.jpg',
    status: 'playable',
    accentColor: 'violet',
  },
  {
    id: 'connect-four',
    title: 'Connect Four',
    minPlayers: 2,
    maxPlayers: 2,
    playerLabel: '2 players',
    category: '7×6 Board',
    description:
      'Drop red or yellow discs into any open column. Connect four of your discs in any direction before your opponent does.',
    image: '/src/assets/images/game_connect_four_1796035009456.jpg',
    status: 'playable',
    accentColor: 'indigo',
  },
];

export function getGameById(id: GameId): GameCatalogItem {
  return GAMES_CATALOG.find((g) => g.id === id) ?? GAMES_CATALOG[0];
}
