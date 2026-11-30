import { GameCatalogItem, GameId } from '../types/game';

export const HERO_ARTWORK = '/src/assets/images/hero_game_night_1796035005864.jpg';

export const GAMES_CATALOG: GameCatalogItem[] = [
  {
    id: 'tic-tac-toe',
    title: 'Tic Tac Toe',
    minPlayers: 2,
    maxPlayers: 2,
    playerLabel: '2 players',
    category: 'Classic Strategy',
    description:
      'Head-to-head 3x3 duels with automatic X/O assignment, win-line highlights, and session score tracking.',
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
    category: 'Quick Reflex',
    description:
      'Secret locked choices with countdown timers and simultaneous reveals—zero peeking before lock-in.',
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
    category: 'Trivia Arena',
    description:
      '10-round live trivia across 8 categories with 15-second timers, instant explanations, and live leaderboards.',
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
    category: 'Board Tactics',
    description:
      'Vertical 7x6 disc battles with gravity drops, four-way line detection, and instant rematches.',
    image: '/src/assets/images/game_connect_four_1796035009456.jpg',
    status: 'playable',
    accentColor: 'indigo',
  },
];

export function getGameById(id: GameId): GameCatalogItem {
  return GAMES_CATALOG.find((g) => g.id === id) ?? GAMES_CATALOG[0];
}
