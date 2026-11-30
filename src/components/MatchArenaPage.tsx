import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Crown,
  Loader2,
  LogOut,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { getGameById } from '../data/games';
import { sortPlayersBySeat } from '../lib/gameEngines';
import { leaveRoom, returnToLobby } from '../lib/roomService';
import { RoomData } from '../types/game';
import { ConnectFourGame } from './games/ConnectFourGame';
import { QuizBattleGame } from './games/QuizBattleGame';
import { RockPaperScissorsGame } from './games/RockPaperScissorsGame';
import { TicTacToeGame } from './games/TicTacToeGame';

interface MatchArenaPageProps {
  room: RoomData;
  currentUid: string;
  onLeftRoom: () => void;
}

export function MatchArenaPage({ room, currentUid, onLeftRoom }: MatchArenaPageProps) {
  const [busy, setBusy] = useState<'back' | 'leave' | null>(null);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);

  const isHost = room.hostId === currentUid;
  const game = getGameById(room.gameType);
  const players = sortPlayersBySeat(room.players);
  const enoughPlayers = players.length >= 2;

  const handleReturnToLobby = async () => {
    if (!isHost) return;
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

  const renderActiveGame = () => {
    switch (room.gameType) {
      case 'tic-tac-toe':
        return <TicTacToeGame room={room} currentUid={currentUid} players={players} />;
      case 'rock-paper-scissors':
        return <RockPaperScissorsGame room={room} currentUid={currentUid} players={players} />;
      case 'quiz-battle':
        return <QuizBattleGame room={room} currentUid={currentUid} players={players} />;
      case 'connect-four':
        return <ConnectFourGame room={room} currentUid={currentUid} players={players} />;
      default:
        return null;
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      {/* Compact Game Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-baseline gap-3 flex-wrap">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#171717] tracking-tight">
            {game.title}
          </h1>
          <span className="font-mono text-xs font-semibold text-[#737373] tabular-nums">
            Room {room.code}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isHost && (
            <button
              type="button"
              disabled={busy !== null}
              onClick={handleReturnToLobby}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#F8FAFC] border border-[#E5E7EB] hover:border-[#6366F1]/50 text-[#171717] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {busy === 'back' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ArrowLeft className="w-4 h-4" />
              )}
              Return to Room
            </button>
          )}
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => setConfirmLeaveOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-rose-50 border border-[#E5E7EB] hover:border-rose-200 text-[#737373] hover:text-rose-700 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            <LogOut className="w-4 h-4" />
            Leave
          </button>
        </div>
      </div>

      {/* Graceful Departure Notice */}
      {!enoughPlayers && (
        <div
          role="status"
          className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex flex-wrap items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold">Another player left the room</p>
              <p className="text-xs text-amber-800/80 mt-0.5">
                At least 2 players are needed to continue.
              </p>
            </div>
          </div>
          {isHost && (
            <button
              type="button"
              onClick={handleReturnToLobby}
              disabled={busy !== null}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              Return to Room
            </button>
          )}
        </div>
      )}

      {/* Main Game Arena + Slim Players Roster */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 rounded-2xl bg-white border border-[#E5E7EB] p-4 sm:p-7 shadow-xs">
          {renderActiveGame()}
        </section>

        <aside className="lg:col-span-4 rounded-2xl bg-white border border-[#E5E7EB] p-5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#171717]">Players</h2>
            <span className="font-mono text-xs text-[#737373] tabular-nums">
              {players.length} in room
            </span>
          </div>

          <div className="space-y-2">
            {players.map((p) => (
              <div
                key={p.uid}
                className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                  p.uid === currentUid
                    ? 'bg-[#EEF2FF]/60 border-[#6366F1]/40'
                    : 'bg-[#F8FAFC] border-[#E5E7EB]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-semibold text-[#171717] truncate">
                      {p.name}
                    </span>
                    {p.uid === currentUid && (
                      <span className="text-xs font-medium text-[#6366F1]">(You)</span>
                    )}
                    {p.uid === room.hostId && (
                      <Crown className="w-3.5 h-3.5 text-[#6366F1] shrink-0" />
                    )}
                  </div>
                </div>

                <span className="text-xs font-medium shrink-0">
                  {p.connected ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <Wifi className="w-3.5 h-3.5" />
                      Online
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-700">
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

      {/* Confirmation Before Leaving an Active Match */}
      {confirmLeaveOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="leave-match-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs"
        >
          <div className="max-w-sm w-full rounded-2xl bg-white border border-[#E5E7EB] p-6 shadow-xl space-y-4">
            <h2 id="leave-match-title" className="font-display text-lg font-bold text-[#171717]">
              Leave Room?
            </h2>
            <p className="text-sm text-[#737373] leading-relaxed">
              Leaving will disconnect you from room{' '}
              <span className="font-mono font-semibold text-[#171717]">{room.code}</span>.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={busy === 'leave'}
                onClick={() => setConfirmLeaveOpen(false)}
                className="px-4 py-2 rounded-xl bg-white hover:bg-[#F8FAFC] border border-[#E5E7EB] text-[#171717] text-sm font-medium transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy === 'leave'}
                onClick={handleLeave}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {busy === 'leave' && <Loader2 className="w-4 h-4 animate-spin" />}
                Leave Room
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
