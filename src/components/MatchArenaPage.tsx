import { useState } from 'react';
import { ArrowLeft, Crown, Loader2, LogOut, Sparkles, Users, Wifi, WifiOff } from 'lucide-react';
import { getGameById } from '../data/games';
import { leaveRoom, returnToLobby } from '../lib/roomService';
import { PlayerInfo, RoomData } from '../types/game';

interface MatchArenaPageProps {
  room: RoomData;
  currentUid: string;
  onLeftRoom: () => void;
}

export function MatchArenaPage({ room, currentUid, onLeftRoom }: MatchArenaPageProps) {
  const [busy, setBusy] = useState<'back' | 'leave' | null>(null);
  const isHost = room.hostId === currentUid;
  const game = getGameById(room.gameType);
  const players: PlayerInfo[] = Object.values(room.players || {}).sort(
    (a, b) => a.seatIndex - b.seatIndex
  );

  const handleReturnToLobby = async () => {
    setBusy('back');
    try {
      await returnToLobby(room.code);
    } finally {
      setBusy(null);
    }
  };

  const handleLeave = async () => {
    setBusy('leave');
    try {
      await leaveRoom(room.code);
      onLeftRoom();
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-cyan-300">
            Synchronized Room · <span className="font-mono tabular-nums">{room.code}</span>
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
            {game.title}
          </h1>
        </div>

        <div className="flex items-center gap-3">
          {isHost && (
            <button
              type="button"
              disabled={busy !== null}
              onClick={handleReturnToLobby}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {busy === 'back' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ArrowLeft className="w-4 h-4" />
              )}
              Return to Waiting Room
            </button>
          )}
          <button
            type="button"
            disabled={busy !== null}
            onClick={handleLeave}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-200 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            {busy === 'leave' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <LogOut className="w-4 h-4" />
            )}
            Leave Room
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 rounded-2xl bg-[#111829] border border-slate-800 overflow-hidden">
          <div className="aspect-[16/9] relative bg-[#080D1A]">
            <img
              src={game.image}
              alt={game.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-80"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#111829] via-[#111829]/45 to-transparent" />
            <div className="absolute bottom-6 left-6 right-6">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-300 mb-2">
                <Sparkles className="w-4 h-4" />
                Game Module Coming Soon
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                Multiplayer Room Sync Verified
              </h2>
              <p className="text-sm text-slate-300 mt-1.5 max-w-xl">
                All {players.length} players transitioned together into this match session in real time.
                Playable {game.title} gameplay will plug directly into this room state in the next phase.
              </p>
            </div>
          </div>
        </div>

        <aside className="lg:col-span-4 rounded-2xl bg-[#111829] border border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-white">Match Players</h2>
            <Users className="w-4.5 h-4.5 text-cyan-400" />
          </div>

          <div className="space-y-2.5">
            {players.map((p) => (
              <div
                key={p.uid}
                className="p-3 rounded-xl bg-[#0B1020] border border-slate-800 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-semibold text-white truncate">
                      {p.name}
                    </span>
                    {p.uid === room.hostId && (
                      <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    )}
                  </div>
                  <p className="text-xs font-mono text-slate-400 tabular-nums mt-0.5">
                    {p.score} pts
                  </p>
                </div>

                <span className="text-xs font-medium shrink-0 inline-flex items-center gap-1">
                  {p.connected ? (
                    <span className="inline-flex items-center gap-1 text-emerald-300">
                      <Wifi className="w-3.5 h-3.5" />
                      Online
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-300">
                      <WifiOff className="w-3.5 h-3.5" />
                      Offline
                    </span>
                  )}
                </span>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
