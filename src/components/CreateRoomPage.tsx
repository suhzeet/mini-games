import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, Loader2, Settings2 } from 'lucide-react';
import { GAMES_CATALOG } from '../data/games';
import { classifyFirebaseError } from '../lib/firebase';
import { createRoom, getSavedPlayerName, RoomActionError, validateDisplayName } from '../lib/roomService';
import { FirebaseSetupIssue, GameId, RoomData } from '../types/game';
import { GameArtwork } from './GameArtwork';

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
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#737373] hover:text-[#171717] transition-colors mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      <div className="rounded-2xl bg-white border border-[#E5E7EB] p-6 sm:p-8 shadow-xs">
        <h1 className="font-display text-2xl font-bold text-[#171717] tracking-tight mb-6">
          Create a Room
        </h1>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Player Name */}
          <div>
            <label
              htmlFor="host-display-name"
              className="block text-sm font-medium text-[#171717] mb-2"
            >
              Your Name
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
              className="w-full px-4 py-3 rounded-xl bg-white border border-[#E5E7EB] focus:border-[#6366F1] focus:outline-none focus:ring-2 focus:ring-[#6366F1]/15 text-[#171717] placeholder:text-[#737373]/60 text-sm sm:text-base transition-colors"
            />
          </div>

          {/* Game Selection */}
          <div>
            <span className="block text-sm font-medium text-[#171717] mb-2.5">
              Select Game
            </span>

            <div className="grid grid-cols-2 gap-3">
              {GAMES_CATALOG.map((game) => {
                const selected = gameType === game.id;
                return (
                  <button
                    key={game.id}
                    type="button"
                    disabled={submitting}
                    onClick={() => handleSelectGame(game.id)}
                    className={`p-3.5 rounded-xl border text-left flex items-center gap-3 transition-all duration-150 cursor-pointer ${
                      selected
                        ? 'bg-[#EEF2FF] border-[#6366F1] text-[#171717]'
                        : 'bg-white border-[#E5E7EB] hover:border-[#6366F1]/40 text-[#171717]'
                    }`}
                  >
                    <GameArtwork gameId={game.id} className="w-9 h-9 shrink-0" />
                    <div className="min-w-0">
                      <span className="block font-display text-sm font-semibold leading-tight truncate">
                        {game.title}
                      </span>
                      <span className="block text-xs text-[#737373] mt-0.5 tabular-nums">
                        {game.playerLabel} · {game.category}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Player Limit */}
          {gameType === 'quiz-battle' && (
            <div>
              <span className="block text-sm font-medium text-[#171717] mb-2">
                Max Players
              </span>
              <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB]">
                {[2, 3, 4].map((count) => {
                  const active = maxPlayers === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      disabled={submitting}
                      onClick={() => setMaxPlayers(count)}
                      className={`py-2 px-3 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                        active
                          ? 'bg-white text-[#171717] shadow-xs border border-[#E5E7EB]'
                          : 'text-[#737373] hover:text-[#171717]'
                      }`}
                    >
                      {count} Players
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Error Feedback */}
          {errorMsg && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm space-y-2"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  {setupIssue && (
                    <p className="font-semibold text-rose-900 mb-0.5">{setupIssue.title}</p>
                  )}
                  <p className="leading-relaxed">{errorMsg}</p>
                </div>
              </div>
              {setupIssue && (
                <div className="pl-6">
                  <button
                    type="button"
                    onClick={onOpenSetupGuide}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6366F1] hover:text-[#4F46E5] underline underline-offset-2 cursor-pointer"
                  >
                    <Settings2 className="w-3.5 h-3.5" />
                    Open Firebase Setup
                  </button>
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] disabled:opacity-60 text-white font-semibold text-sm sm:text-base transition-colors duration-150 cursor-pointer whitespace-nowrap"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Creating Room...
              </>
            ) : (
              'Create Room'
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
