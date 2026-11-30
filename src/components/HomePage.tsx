import { useState } from 'react';
import { ArrowRight, Gamepad2, LogIn, Plus, Users } from 'lucide-react';
import { GAMES_CATALOG, HERO_ARTWORK } from '../data/games';
import { GameId } from '../types/game';

interface HomePageProps {
  onCreateRoom: (preselectedGame?: GameId) => void;
  onJoinRoom: () => void;
}

function GameCardArtwork({ src, title }: { src: string; title: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="w-full h-full bg-gradient-to-br from-indigo-950 via-[#121C36] to-cyan-950 flex flex-col items-center justify-center p-4 text-center">
        <Gamepad2 className="w-8 h-8 text-cyan-400/80 mb-2" />
        <span className="font-display text-sm font-semibold text-slate-300">{title}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`${title} game preview`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
    />
  );
}

export function HomePage({ onCreateRoom, onJoinRoom }: HomePageProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <div className="space-y-20 pb-20">
      {/* 1. Play Now Hero Section */}
      <section className="pt-8 sm:pt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* Hero Copy & Primary Actions */}
            <div className="lg:col-span-6 flex flex-col justify-center py-2">
              <p className="text-xs sm:text-sm font-medium text-cyan-300 tracking-wide mb-3">
                Private Multiplayer Lobby · 2 to 4 Players
              </p>

              <h1 className="font-display text-4xl sm:text-5xl font-bold text-white tracking-tight leading-[1.1] text-balance mb-5">
                Play Together in Instant Private Rooms
              </h1>

              <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl mb-8">
                Spin up a private game room in seconds, share a 6-character code with friends,
                and sync across desktop and mobile browsers with zero sign-up friction.
              </p>

              {/* Play Now Buttons */}
              <div className="flex flex-wrap items-center gap-4 mb-8">
                <button
                  type="button"
                  onClick={() => onCreateRoom()}
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 hover:from-indigo-400 hover:to-cyan-400 text-white font-semibold text-sm sm:text-base shadow-lg shadow-indigo-500/20 transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                >
                  <Plus className="w-4.5 h-4.5" />
                  Create Room
                </button>

                <button
                  type="button"
                  onClick={onJoinRoom}
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-xl bg-[#131B2E] hover:bg-[#19233B] border border-slate-700 hover:border-cyan-400/50 text-slate-100 font-semibold text-sm sm:text-base transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <LogIn className="w-4.5 h-4.5 text-cyan-400" />
                  Join Room
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm text-slate-400">
                <span>6-character room codes</span>
                <span aria-hidden="true">·</span>
                <span>Live player presence</span>
                <span aria-hidden="true">·</span>
                <span>Guest play enabled</span>
              </div>
            </div>

            {/* Hero Key Artwork */}
            <div className="lg:col-span-6">
              <div className="relative h-64 sm:h-80 lg:h-full min-h-[300px] rounded-2xl overflow-hidden border border-slate-800 bg-[#111829]">
                {heroImgFailed ? (
                  <div className="w-full h-full bg-gradient-to-br from-[#0E162B] via-[#151F3E] to-[#0B2239] flex flex-col items-center justify-center p-8 text-center">
                    <Gamepad2 className="w-12 h-12 text-cyan-400 mb-3" />
                    <p className="font-display text-lg font-bold text-white">Friends Game Hub</p>
                    <p className="text-sm text-slate-400 mt-1">Real-time room lobby ready</p>
                  </div>
                ) : (
                  <img
                    src={HERO_ARTWORK}
                    alt="Friends Game Hub illuminated multiplayer tabletop arena"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#080D1A]/85 via-[#080D1A]/20 to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
                  <div>
                    <p className="font-display text-base sm:text-lg font-bold text-white">
                      Play Now
                    </p>
                    <p className="text-xs sm:text-sm text-slate-300">
                      Host a room or enter a friend&apos;s code to sync instantly
                    </p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-cyan-300 tabular-nums whitespace-nowrap shrink-0">
                    2–4 PLAYERS
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Available Games Section */}
      <section id="available-games" className="scroll-mt-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Available Games
              </h2>
              <p className="text-sm sm:text-base text-slate-400 mt-1.5">
                Choose a game when creating your room. New playable titles launch onto this shared room engine.
              </p>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 tabular-nums shrink-0">
              4 Upcoming Mini-Games
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {GAMES_CATALOG.map((game) => (
              <article
                key={game.id}
                className="group rounded-2xl bg-[#111829] border border-slate-800/90 hover:border-indigo-500/50 overflow-hidden transition-colors duration-150 flex flex-col"
              >
                <div className="relative aspect-[16/10] bg-[#0B1020] overflow-hidden">
                  <GameCardArtwork src={game.image} title={game.title} />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#111829] via-transparent to-transparent" />
                </div>

                <div className="p-6 flex-1 flex flex-col">
                  <div className="flex items-baseline justify-between gap-4 mb-2">
                    <h3 className="font-display text-xl font-bold text-white">
                      {game.title}
                    </h3>
                    <span className="text-xs font-semibold text-amber-300 whitespace-nowrap shrink-0">
                      Coming Soon
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-slate-400 mb-3 tabular-nums">
                    <Users className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span>{game.playerLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{game.category}</span>
                  </div>

                  <p className="text-sm text-slate-300 leading-relaxed mb-6 flex-1">
                    {game.description}
                  </p>

                  <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between gap-4">
                    <span className="text-xs text-slate-400">
                      Lobby staging available
                    </span>
                    <button
                      type="button"
                      onClick={() => onCreateRoom(game.id)}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-cyan-300 hover:text-cyan-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Host Lobby
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 3. How to Play Section */}
      <section id="how-to-play" className="scroll-mt-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="mb-8">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
              How to Play
            </h2>
            <p className="text-sm sm:text-base text-slate-400 mt-1.5">
              Three steps from opening your browser to a live synchronized game room.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-2xl bg-[#111829] border border-slate-800/90 p-6">
              <p className="font-mono text-sm font-semibold text-cyan-400 mb-3 tabular-nums">
                01. Create a Room
              </p>
              <h3 className="font-display text-lg font-bold text-white mb-2">
                Set Name and Capacity
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Enter your display name, choose a 2 to 4 player cap, and generate a unique
                6-character room code as the host.
              </p>
            </div>

            <div className="rounded-2xl bg-[#111829] border border-slate-800/90 p-6">
              <p className="font-mono text-sm font-semibold text-indigo-400 mb-3 tabular-nums">
                02. Invite Friends
              </p>
              <h3 className="font-display text-lg font-bold text-white mb-2">
                Share Your Room Code
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Copy your room code or invite link. Friends enter the code on any phone,
                tablet, or laptop to appear in your roster live.
              </p>
            </div>

            <div className="rounded-2xl bg-[#111829] border border-slate-800/90 p-6">
              <p className="font-mono text-sm font-semibold text-violet-400 mb-3 tabular-nums">
                03. Launch Together
              </p>
              <h3 className="font-display text-lg font-bold text-white mb-2">
                Start When Ready
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Once at least two players are connected in the waiting room, the host starts
                the session for everyone simultaneously.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
