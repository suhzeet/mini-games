import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, Loader2, LogIn, Settings2 } from 'lucide-react';
import { classifyFirebaseError } from '../lib/firebase';
import {
  getSavedPlayerName,
  joinRoom,
  normalizeRoomCode,
  RoomActionError,
  validateDisplayName,
} from '../lib/roomService';
import { FirebaseSetupIssue, RoomData } from '../types/game';

interface JoinRoomPageProps {
  initialRoomCode?: string;
  onBack: () => void;
  onRoomJoined: (room: RoomData) => void;
  onOpenSetupGuide: () => void;
}

export function JoinRoomPage({
  initialRoomCode = '',
  onBack,
  onRoomJoined,
  onOpenSetupGuide,
}: JoinRoomPageProps) {
  const [displayName, setDisplayName] = useState(() => getSavedPlayerName());
  const [roomCode, setRoomCode] = useState(() => normalizeRoomCode(initialRoomCode));
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [setupIssue, setSetupIssue] = useState<FirebaseSetupIssue | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSetupIssue(null);

    const nameErr = validateDisplayName(displayName);
    if (nameErr) {
      setErrorMsg(nameErr);
      return;
    }

    const normalized = normalizeRoomCode(roomCode);
    if (normalized.length !== 6) {
      setErrorMsg('Please enter the full 6-character room code.');
      return;
    }

    setSubmitting(true);
    try {
      const room = await joinRoom({
        displayName,
        roomCode: normalized,
      });
      onRoomJoined(room);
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
            : 'Unable to join room. Verify the code and try again.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-10 sm:py-14">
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
            Join a Room
          </h1>
          <p className="text-sm text-slate-400 mt-1.5">
            Enter your display name and the 6-character room code shared by your host.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label
              htmlFor="guest-display-name"
              className="block text-sm font-medium text-slate-200 mb-2"
            >
              Your Display Name
            </label>
            <input
              id="guest-display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Jordan"
              maxLength={20}
              required
              disabled={submitting}
              className="w-full px-4 py-3 rounded-xl bg-[#0B1020] border border-slate-700 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 text-white placeholder:text-slate-500 text-sm sm:text-base transition-colors"
            />
          </div>

          <div>
            <label
              htmlFor="join-room-code"
              className="block text-sm font-medium text-slate-200 mb-2"
            >
              6-Character Room Code
            </label>
            <input
              id="join-room-code"
              type="text"
              value={roomCode}
              onChange={(e) => setRoomCode(normalizeRoomCode(e.target.value))}
              placeholder="ABC234"
              maxLength={6}
              required
              disabled={submitting}
              autoComplete="off"
              spellCheck={false}
              className="w-full px-4 py-3.5 rounded-xl bg-[#0B1020] border border-slate-700 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 font-mono text-xl font-bold tracking-[0.28em] text-center uppercase text-cyan-300 placeholder:text-slate-600 transition-colors tabular-nums"
            />
            <p className="text-xs text-slate-500 mt-1.5">
              Letters and numbers are case-insensitive and auto-formatted.
            </p>
          </div>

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
                Joining Room...
              </>
            ) : (
              <>
                <LogIn className="w-4.5 h-4.5" />
                Join Room
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
