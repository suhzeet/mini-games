import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, Loader2, Plus, Settings2, Users } from 'lucide-react';
import { GAMES_CATALOG } from '../data/games';
import { classifyFirebaseError } from '../lib/firebase';
import { createRoom, getSavedPlayerName, RoomActionError, validateDisplayName } from '../lib/roomService';
import { FirebaseSetupIssue, GameId, RoomData } from '../types/game';

interface CreateRoomPageProps {
  initialGameId?: GameId;
  onBack: () => void;
  onRoomCreated: (room: RoomData) => void;
  onOpenSetupGuide: () => void;
}

export function CreateRoomPage({
  initialGameId = 'tic-tac-toe',
  onBack,
  onRoomCreated,
  onOpenSetupGuide,
}: CreateRoomPageProps) {
  const [displayName, setDisplayName] = useState(() => getSavedPlayerName());
  const [gameType, setGameType] = useState<GameId>(initialGameId);
  const [maxPlayers, setMaxPlayers] = useState<number>(() =>
    initialGameId === 'quiz-battle' ? 4 : 2
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [setupIssue, setSetupIssue] = useState<FirebaseSetupIssue | null>(null);

  const handleSelectGame = (nextGame: GameId) => {
    setGameType(nextGame);
    if (nextGame !== 'quiz-battle' && maxPlayers > 2) {
      setMaxPlayers(2);
    } else if (nextGame === 'quiz-battle' && maxPlayers === 2) {
      setMaxPlayers(4);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSetupIssue(null);

    const nameErr = validateDisplayName(displayName);
    if (nameErr) {
      setErrorMsg(nameErr);
      return;
    }

    setSubmitting(true);
    try {
      const room = await createRoom({
        displayName,
        maxPlayers,
        gameType,
      });
      onRoomCreated(room);
    } catch (err) {
      const classified = classifyFirebaseError(err);
      if (classified) {
        setSetupIssue(classified);
        setErrorMsg(classified.message);
      } else if (err instanceof RoomActionError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Unable to create room right now. Please try again.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-400 hover:text-white transition-colors mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Home
      </button>

      <div className="rounded-2xl bg-[#111829] border border-slate-800 p-6 sm:p-8 shadow-xl">
        <div className="mb-7">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Create Private Room
          </h1>
          <p className="text-sm text-slate-400 mt-1.5">
            Generate a unique 6-character code and invite up to 4 friends into your lobby.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Display Name */}
          <div>
            <label
              htmlFor="host-display-name"
              className="block text-sm font-medium text-slate-200 mb-2"
            >
              Your Display Name
            </label>
            <input
              id="host-display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Alex"
              maxLength={20}
              required
              disabled={submitting}
              className="w-full px-4 py-3 rounded-xl bg-[#0B1020] border border-slate-700 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 text-white placeholder:text-slate-500 text-sm sm:text-base transition-colors"
            />
            <p className="text-xs text-slate-500 mt-1.5">
              2 to 20 characters. Visible to everyone in your room.
            </p>
          </div>

          {/* Max Players (2–4) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-slate-200 flex items-center gap-2">
                <Users className="w-4 h-4 text-cyan-400" />
                Maximum Players
              </span>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {maxPlayers} slots
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 p-1.5 rounded-xl bg-[#0B1020] border border-slate-800">
              {[2, 3, 4].map((count) => {
                const active = maxPlayers === count;
                const lockedForTwoPlayer = gameType !== 'quiz-battle' && count > 2;
                return (
                  <button
                    key={count}
                    type="button"
                    disabled={submitting || lockedForTwoPlayer}
                    onClick={() => setMaxPlayers(count)}
                    className={`py-2.5 px-3 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer tabular-nums disabled:opacity-40 disabled:cursor-not-allowed ${
                      active
                        ? 'bg-indigo-500 text-white shadow-sm'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                    }`}
                  >
                    {count} Players
                  </button>
                );
              })}
            </div>
            {gameType !== 'quiz-battle' && (
              <p className="text-xs text-slate-500 mt-1.5">
                Selected game is 2 players. Choose Quiz Battle below for 3–4 player rooms.
              </p>
            )}
          </div>

          {/* Game Selection */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-slate-200">
                Room Game Mode
              </span>
              <span className="text-xs text-slate-400">
                Can be changed in waiting room
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {GAMES_CATALOG.map((game) => {
                const selected = gameType === game.id;
                return (
                  <button
                    key={game.id}
                    type="button"
                    disabled={submitting}
                    onClick={() => handleSelectGame(game.id)}
                    className={`text-left p-3.5 rounded-xl border transition-all duration-150 cursor-pointer ${
                      selected
                        ? 'bg-indigo-500/15 border-cyan-400 text-white'
                        : 'bg-[#0B1020] border-slate-800 hover:border-slate-600 text-slate-300'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-sm font-bold text-white">
                        {game.title}
                      </span>
                      <span className="text-[11px] font-medium text-emerald-300 shrink-0">
                        Playable
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1 tabular-nums">
                      {game.playerLabel} · {game.category}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Error Feedback */}
          {errorMsg && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm space-y-2"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4.5 h-4.5 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  {setupIssue && (
                    <p className="font-semibold text-white mb-0.5">{setupIssue.title}</p>
                  )}
                  <p className="text-rose-200/90 leading-relaxed">{errorMsg}</p>
                </div>
              </div>
              {setupIssue && (
                <div className="pl-7">
                  <button
                    type="button"
                    onClick={onOpenSetupGuide}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200 underline underline-offset-2 cursor-pointer"
                  >
                    <Settings2 className="w-3.5 h-3.5" />
                    Open Firebase Setup Instructions
                  </button>
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 hover:from-indigo-400 hover:to-cyan-400 disabled:opacity-60 text-white font-semibold text-base transition-all duration-150 cursor-pointer whitespace-nowrap"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4.5 h-4.5 animate-spin" />
                Creating Private Room...
              </>
            ) : (
              <>
                <Plus className="w-4.5 h-4.5" />
                Create Room & Generate Code
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
