import { ArrowRight } from 'lucide-react';
import { GAMES_CATALOG } from '../data/games';
import { GameId } from '../types/game';
import { GameArtwork } from './GameArtwork';

interface HomePageProps {
  onCreateRoom: (preselectedGame?: GameId) => void;
  onJoinRoom: () => void;
}

const HOW_TO_PLAY_STEPS = [
  {
    step: '01',
    title: 'Create a room',
    detail:
      'Enter your name, pick a game, and generate a private 6-character room code. No account or sign-up required.',
  },
  {
    step: '02',
    title: 'Invite your friends',
    detail:
      'Share the room code or direct invite link. Friends join from any desktop or mobile browser in seconds.',
  },
  {
    step: '03',
    title: 'Play and rematch',
    detail:
      'Once 2 to 4 players are in the lobby, the host starts the match. Moves, timers, and scores sync live for everyone.',
  },
];

export function HomePage({ onCreateRoom, onJoinRoom }: HomePageProps) {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-20 space-y-16 sm:space-y-20">
      {/* Playful Minimal Hero Section */}
      <section className="relative rounded-3xl bg-white/80 backdrop-blur-xs border border-[#E5E7EB] px-6 py-12 sm:px-12 sm:py-16 overflow-hidden shadow-xs">
        {/* Subtle monochrome-indigo game piece accents on edges */}
        <svg
          viewBox="0 0 120 160"
          fill="none"
          aria-hidden="true"
          className="hidden md:block pointer-events-none select-none absolute left-6 top-1/2 -translate-y-1/2 w-24 h-32 text-[#6366F1]/15"
        >
          <rect x="8" y="16" width="44" height="44" rx="12" stroke="currentColor" strokeWidth="2.5" />
          <path d="M22 30L38 46M38 30L22 46" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          <circle cx="72" cy="112" r="18" stroke="currentColor" strokeWidth="2.5" />
          <circle cx="28" cy="116" r="6" fill="currentColor" />
        </svg>

        <svg
          viewBox="0 0 120 160"
          fill="none"
          aria-hidden="true"
          className="hidden md:block pointer-events-none select-none absolute right-6 top-1/2 -translate-y-1/2 w-24 h-32 text-[#6366F1]/15"
        >
          <circle cx="82" cy="40" r="18" stroke="currentColor" strokeWidth="2.5" />
          <rect x="34" y="88" width="52" height="52" rx="14" stroke="currentColor" strokeWidth="2.5" />
          <circle cx="51" cy="105" r="4.5" fill="currentColor" />
          <circle cx="69" cy="105" r="4.5" stroke="currentColor" strokeWidth="2" />
          <circle cx="51" cy="123" r="4.5" stroke="currentColor" strokeWidth="2" />
          <circle cx="69" cy="123" r="4.5" fill="currentColor" />
        </svg>

        <div className="relative max-w-xl mx-auto text-center space-y-5">
          <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#171717] tracking-tight leading-[1.12] text-balance">
            Play games. Connect with friends.
          </h1>

          <p className="text-base sm:text-lg text-[#737373] leading-relaxed">
            Create a room, invite your friends, and start playing.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onCreateRoom()}
              className="w-full sm:w-auto inline-flex items-center justify-center px-7 py-3 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] text-white font-semibold text-sm sm:text-base transition-all duration-150 hover:-translate-y-0.5 shadow-xs whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2"
            >
              Create Room
            </button>

            <button
              type="button"
              onClick={onJoinRoom}
              className="w-full sm:w-auto inline-flex items-center justify-center px-7 py-3 rounded-xl bg-white hover:bg-[#EEF2FF]/60 border border-[#E5E7EB] hover:border-[#6366F1]/50 text-[#171717] font-semibold text-sm sm:text-base transition-all duration-150 hover:-translate-y-0.5 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2"
            >
              Join Room
            </button>
          </div>
        </div>
      </section>

      {/* Games Section */}
      <section id="games" className="scroll-mt-24 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#171717] tracking-tight">
            Games
          </h2>
          <p className="text-sm text-[#737373]">
            Click any game to open a private room and invite friends.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
          {GAMES_CATALOG.map((game) => (
            <button
              key={game.id}
              type="button"
              onClick={() => onCreateRoom(game.id)}
              className="group text-left rounded-2xl bg-white border border-[#E5E7EB] hover:border-[#6366F1]/60 hover:shadow-md hover:-translate-y-0.5 transition-all duration-150 p-5 sm:p-6 flex flex-col justify-between gap-5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2"
            >
              <div className="flex items-start gap-4">
                <div className="w-14 h-14 rounded-2xl bg-[#F8FAFC] group-hover:bg-[#EEF2FF] flex items-center justify-center shrink-0 transition-colors duration-150">
                  <GameArtwork
                    gameId={game.id}
                    className="w-12 h-12 transition-transform duration-150 group-hover:scale-105"
                  />
                </div>

                <div className="min-w-0 space-y-1.5">
                  <h3 className="font-display text-base sm:text-lg font-semibold text-[#171717] leading-snug">
                    {game.title}
                  </h3>
                  <p className="text-xs text-[#737373] tabular-nums">
                    {game.playerLabel} · {game.category}
                  </p>
                  <p className="text-sm text-[#737373] leading-relaxed pt-0.5">
                    {game.description}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6366F1] group-hover:text-[#4F46E5] transition-colors">
                  Play
                  <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* How to Play Section */}
      <section id="how-to-play" className="scroll-mt-24 space-y-6 pb-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#171717] tracking-tight">
            How to Play
          </h2>
          <p className="text-sm text-[#737373]">
            Private 2 to 4 player rooms synced in real time across devices.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {HOW_TO_PLAY_STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-2xl bg-white border border-[#E5E7EB] p-5 sm:p-6 space-y-3"
            >
              <span className="w-8 h-8 rounded-lg bg-[#EEF2FF] text-[#6366F1] font-mono text-xs font-bold flex items-center justify-center tabular-nums">
                {item.step}
              </span>
              <h3 className="font-display text-base font-semibold text-[#171717]">
                {item.title}
              </h3>
              <p className="text-sm text-[#737373] leading-relaxed">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
