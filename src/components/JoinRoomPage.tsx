import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, Loader2, Settings2 } from 'lucide-react';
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
      setErrorMsg('Please enter a valid 6-character room code.');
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
    <div className="max-w-md mx-auto px-4 sm:px-6 py-10 sm:py-14">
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
          Join a Room
        </h1>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="guest-display-name"
              className="block text-sm font-medium text-[#171717] mb-2"
            >
              Your Name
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
              className="w-full px-4 py-3 rounded-xl bg-white border border-[#E5E7EB] focus:border-[#6366F1] focus:outline-none focus:ring-2 focus:ring-[#6366F1]/15 text-[#171717] placeholder:text-[#737373]/60 text-sm sm:text-base transition-colors"
            />
          </div>

          <div>
            <label
              htmlFor="join-room-code"
              className="block text-sm font-medium text-[#171717] mb-2"
            >
              Room Code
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
              className="w-full px-4 py-3.5 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] focus:bg-white focus:border-[#6366F1] focus:outline-none focus:ring-2 focus:ring-[#6366F1]/15 font-mono text-2xl font-bold tracking-[0.28em] text-center uppercase text-[#171717] placeholder:text-[#737373]/40 transition-colors tabular-nums"
            />
          </div>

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
                Joining Room...
              </>
            ) : (
              'Join Room'
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
