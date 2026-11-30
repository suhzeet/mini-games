import { ArrowRight } from 'lucide-react';
import { GAMES_CATALOG } from '../data/games';
import { GameId } from '../types/game';
import { GameArtwork } from './GameArtwork';

interface HomePageProps {
  onCreateRoom: (preselectedGame?: GameId) => void;
  onJoinRoom: () => void;
}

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
        <h2 className="font-display text-xl sm:text-2xl font-bold text-[#171717] tracking-tight">
          Games
        </h2>

        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {GAMES_CATALOG.map((game) => (
            <button
              key={game.id}
              type="button"
              onClick={() => onCreateRoom(game.id)}
              className="group text-left rounded-2xl bg-white border border-[#E5E7EB] hover:border-[#6366F1]/60 hover:shadow-md transition-all duration-150 p-5 sm:p-6 flex flex-col justify-between gap-6 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2"
            >
              <div className="w-14 h-14 flex items-center justify-center transition-transform duration-150 group-hover:scale-105">
                <GameArtwork gameId={game.id} className="w-14 h-14" />
              </div>

              <div className="space-y-3">
                <h3 className="font-display text-base sm:text-lg font-semibold text-[#171717] leading-snug">
                  {game.title}
                </h3>

                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6366F1] group-hover:text-[#4F46E5] transition-colors">
                  Play
                  <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
