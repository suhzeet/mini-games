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
      {/* Minimal Hero Section */}
      <section className="max-w-2xl mx-auto text-center space-y-6">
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
            className="w-full sm:w-auto inline-flex items-center justify-center px-7 py-3 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] text-white font-semibold text-sm sm:text-base transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2"
          >
            Create Room
          </button>

          <button
            type="button"
            onClick={onJoinRoom}
            className="w-full sm:w-auto inline-flex items-center justify-center px-7 py-3 rounded-xl bg-white hover:bg-[#F8FAFC] border border-[#E5E7EB] hover:border-[#6366F1]/50 text-[#171717] font-semibold text-sm sm:text-base transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2"
          >
            Join Room
          </button>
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
              className="group text-left rounded-2xl bg-white border border-[#E5E7EB] hover:border-[#6366F1]/60 hover:shadow-md transition-all duration-150 p-5 sm:p-6 flex flex-col justify-between gap-5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2"
            >
              <div className="flex items-start gap-4">
                <div className="w-13 h-13 flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105">
                  <GameArtwork gameId={game.id} className="w-13 h-13" />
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
              className="rounded-2xl bg-white border border-[#E5E7EB] p-5 sm:p-6 space-y-2.5"
            >
              <span className="font-mono text-xs font-semibold text-[#6366F1] tabular-nums">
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
