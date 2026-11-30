import { GameId } from '../types/game';

interface GameArtworkProps {
  gameId: GameId;
  className?: string;
}

export function GameArtwork({ gameId, className = 'w-12 h-12' }: GameArtworkProps) {
  switch (gameId) {
    case 'tic-tac-toe':
      return (
        <svg
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <rect
            x="4"
            y="4"
            width="56"
            height="56"
            rx="12"
            fill="#F8FAFC"
            stroke="#E5E7EB"
            strokeWidth="2"
          />
          <line x1="23" y1="12" x2="23" y2="52" stroke="#E5E7EB" strokeWidth="2" strokeLinecap="round" />
          <line x1="41" y1="12" x2="41" y2="52" stroke="#E5E7EB" strokeWidth="2" strokeLinecap="round" />
          <line x1="12" y1="23" x2="52" y2="23" stroke="#E5E7EB" strokeWidth="2" strokeLinecap="round" />
          <line x1="12" y1="41" x2="52" y2="41" stroke="#E5E7EB" strokeWidth="2" strokeLinecap="round" />
          {/* X */}
          <path d="M13 13L19 19M19 13L13 19" stroke="#6366F1" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M29 29L35 35M35 29L29 35" stroke="#6366F1" strokeWidth="2.5" strokeLinecap="round" />
          {/* O */}
          <circle cx="46" cy="16" r="3.5" stroke="#171717" strokeWidth="2.5" />
          <circle cx="16" cy="46" r="3.5" stroke="#171717" strokeWidth="2.5" />
        </svg>
      );

    case 'rock-paper-scissors':
      return (
        <svg
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <rect
            x="4"
            y="4"
            width="56"
            height="56"
            rx="12"
            fill="#F8FAFC"
            stroke="#E5E7EB"
            strokeWidth="2"
          />
          {/* Rock (circle/stone) */}
          <circle cx="20" cy="24" r="6.5" fill="#EEF2FF" stroke="#6366F1" strokeWidth="2" />
          {/* Paper (sheet) */}
          <rect x="37" y="16" width="12" height="15" rx="2.5" fill="#FFFFFF" stroke="#171717" strokeWidth="2" />
          <line x1="40" y1="21" x2="46" y2="21" stroke="#737373" strokeWidth="1.75" strokeLinecap="round" />
          <line x1="40" y1="25.5" x2="45" y2="25.5" stroke="#737373" strokeWidth="1.75" strokeLinecap="round" />
          {/* Scissors (crossed blades + loops) */}
          <circle cx="26" cy="46" r="3" stroke="#6366F1" strokeWidth="2" />
          <circle cx="38" cy="46" r="3" stroke="#6366F1" strokeWidth="2" />
          <path d="M28 43.5L36 35M36 43.5L28 35" stroke="#171717" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'quiz-battle':
      return (
        <svg
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <rect
            x="4"
            y="4"
            width="56"
            height="56"
            rx="12"
            fill="#F8FAFC"
            stroke="#E5E7EB"
            strokeWidth="2"
          />
          {/* Prompt lines */}
          <rect x="13" y="14" width="38" height="7" rx="3.5" fill="#EEF2FF" />
          <path
            d="M17 17.5H39"
            stroke="#6366F1"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {/* 4 Option blocks */}
          <rect x="13" y="26" width="17" height="10" rx="3" fill="#6366F1" />
          <path d="M18.5 31L20.5 33L24.5 29" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="34" y="26" width="17" height="10" rx="3" fill="#FFFFFF" stroke="#E5E7EB" strokeWidth="2" />
          <rect x="13" y="40" width="17" height="10" rx="3" fill="#FFFFFF" stroke="#E5E7EB" strokeWidth="2" />
          <rect x="34" y="40" width="17" height="10" rx="3" fill="#FFFFFF" stroke="#E5E7EB" strokeWidth="2" />
        </svg>
      );

    case 'connect-four':
      return (
        <svg
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <rect
            x="4"
            y="8"
            width="56"
            height="48"
            rx="10"
            fill="#EEF2FF"
            stroke="#6366F1"
            strokeWidth="2"
          />
          {/* Row 1 */}
          <circle cx="15.5" cy="20" r="4.5" fill="#FFFFFF" stroke="#C7D2FE" strokeWidth="1.5" />
          <circle cx="26.5" cy="20" r="4.5" fill="#FFFFFF" stroke="#C7D2FE" strokeWidth="1.5" />
          <circle cx="37.5" cy="20" r="4.5" fill="#EF4444" />
          <circle cx="48.5" cy="20" r="4.5" fill="#FFFFFF" stroke="#C7D2FE" strokeWidth="1.5" />
          {/* Row 2 */}
          <circle cx="15.5" cy="32" r="4.5" fill="#FFFFFF" stroke="#C7D2FE" strokeWidth="1.5" />
          <circle cx="26.5" cy="32" r="4.5" fill="#EF4444" />
          <circle cx="37.5" cy="32" r="4.5" fill="#FACC15" />
          <circle cx="48.5" cy="32" r="4.5" fill="#FFFFFF" stroke="#C7D2FE" strokeWidth="1.5" />
          {/* Row 3 */}
          <circle cx="15.5" cy="44" r="4.5" fill="#EF4444" />
          <circle cx="26.5" cy="44" r="4.5" fill="#FACC15" />
          <circle cx="37.5" cy="44" r="4.5" fill="#EF4444" />
          <circle cx="48.5" cy="44" r="4.5" fill="#FACC15" />
        </svg>
      );
  }
}
