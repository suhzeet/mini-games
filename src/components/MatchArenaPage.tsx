import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Crown,
  Loader2,
  LogOut,
  Users,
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
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      {/* Match Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-cyan-300">
            Room <span className="font-mono tabular-nums">{room.code}</span> · {game.category}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-0.5">
            {game.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isHost && (
            <button
              type="button"
              disabled={busy !== null}
              onClick={handleReturnToLobby}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/40 text-indigo-100 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {busy === 'back' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ArrowLeft className="w-4 h-4" />
              )}
              Back to Waiting Room
            </button>
          )}
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => setConfirmLeaveOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-200 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            <LogOut className="w-4 h-4" />
            Leave Match
          </button>
        </div>
      </div>

      {/* Graceful Departure Notice */}
      {!enoughPlayers && (
        <div
          role="status"
          className="p-4 rounded-xl bg-amber-500/10 border border-amber-400/40 text-amber-100 flex flex-wrap items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-white">
                Another player left the room
              </p>
              <p className="text-xs text-amber-100/80 mt-0.5">
                At least 2 players are needed to continue. Return to the Waiting Room to invite a friend or switch games.
              </p>
            </div>
          </div>
          {isHost && (
            <button
              type="button"
              onClick={handleReturnToLobby}
              disabled={busy !== null}
              className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs sm:text-sm font-semibold hover:bg-amber-300 transition-colors whitespace-nowrap cursor-pointer"
            >
              Return to Waiting Room
            </button>
          )}
        </div>
      )}

      {/* Main Game Arena + Live Roster Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 rounded-2xl bg-[#111829] border border-slate-800 p-3.5 sm:p-7">
          {renderActiveGame()}
        </section>

        <aside className="lg:col-span-4 rounded-2xl bg-[#111829] border border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-white">Match Players</h2>
            <Users className="w-4.5 h-4.5 text-cyan-400" />
          </div>

          <div className="space-y-2.5">
            {players.map((p) => (
              <div
                key={p.uid}
                className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                  p.uid === currentUid
                    ? 'bg-indigo-500/10 border-indigo-400/40'
                    : 'bg-[#0B1020] border-slate-800'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-semibold text-white truncate">
                      {p.name}
                    </span>
                    {p.uid === currentUid && (
                      <span className="text-xs text-cyan-300">(You)</span>
                    )}
                    {p.uid === room.hostId && (
                      <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-slate-400 tabular-nums mt-0.5">
                    Seat 0{p.seatIndex + 1}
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

      {/* Confirmation Before Leaving an Active Match */}
      {confirmLeaveOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="leave-match-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div className="max-w-sm w-full rounded-2xl bg-[#111829] border border-slate-800 p-6 shadow-2xl space-y-4">
            <h2 id="leave-match-title" className="font-display text-lg font-bold text-white">
              Leave Active Match?
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Leaving will disconnect you from room{' '}
              <span className="font-mono text-cyan-300">{room.code}</span> and notify the other players.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={busy === 'leave'}
                onClick={() => setConfirmLeaveOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#0B1020] hover:bg-slate-800 border border-slate-700 text-slate-200 text-sm font-semibold transition-colors cursor-pointer"
              >
                Stay in Match
              </button>
              <button
                type="button"
                disabled={busy === 'leave'}
                onClick={handleLeave}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-sm font-semibold transition-colors cursor-pointer"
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
