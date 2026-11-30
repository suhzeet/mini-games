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
      'Head-to-head tactical 3x3 duels with turn timers, rematch streaks, and instant score tracking.',
    image: '/src/assets/images/game_tic_tac_toe_1796035005582.jpg',
    status: 'coming_soon',
    accentColor: 'cyan',
  },
  {
    id: 'rock-paper-scissors',
    title: 'Rock Paper Scissors',
    minPlayers: 2,
    maxPlayers: 4,
    playerLabel: '2–4 players',
    category: 'Quick Reflex',
    description:
      'Simultaneous secret hand throws across multi-round knockouts with live reveal animations.',
    image: '/src/assets/images/game_rock_paper_scissors_1796035005585.jpg',
    status: 'coming_soon',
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
      'Fast-paced buzzer rounds where accuracy and reaction speed earn bonus streak points.',
    image: '/src/assets/images/game_quiz_battle_1796035007446.jpg',
    status: 'coming_soon',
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
      'Vertical 7x6 disc battles requiring sharp foresight to align four tokens before your rival.',
    image: '/src/assets/images/game_connect_four_1796035009456.jpg',
    status: 'coming_soon',
    accentColor: 'indigo',
  },
];

export function getGameById(id: GameId): GameCatalogItem {
  return GAMES_CATALOG.find((g) => g.id === id) ?? GAMES_CATALOG[0];
}
