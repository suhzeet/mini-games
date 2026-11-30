import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  Hand,
  Loader2,
  Lock,
  RotateCcw,
  Scissors,
  Trophy,
} from 'lucide-react';
import { getServerNow } from '../../lib/firebase';
import {
  getStoredRpsSecret,
  resolveRpsRound,
  restartRpsRound,
  revealRpsChoice,
  submitRpsChoice,
} from '../../lib/gameService';
import { RPS_ROUND_SECONDS } from '../../lib/gameEngines';
import { PlayerInfo, RoomData, RpsChoice } from '../../types/game';

interface RockPaperScissorsGameProps {
  room: RoomData;
  currentUid: string;
  players: PlayerInfo[];
}

const CHOICES: Array<{
  id: RpsChoice;
  label: string;
  beats: string;
  Icon: typeof Hand;
}> = [
  { id: 'rock', label: 'Rock', beats: 'Crushes Scissors', Icon: Hand },
  { id: 'paper', label: 'Paper', beats: 'Covers Rock', Icon: FileText },
  { id: 'scissors', label: 'Scissors', beats: 'Cuts Paper', Icon: Scissors },
];

function ChoiceVisual({ choice }: { choice: RpsChoice | 'timeout' }) {
  if (choice === 'timeout') {
    return (
      <div className="flex flex-col items-center gap-2 text-rose-300">
        <div className="w-16 h-16 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center">
          <Clock className="w-8 h-8" />
        </div>
        <span className="font-display font-bold text-base">Timed Out</span>
      </div>
    );
  }

  const item = CHOICES.find((c) => c.id === choice)!;
  const Icon = item.Icon;
  return (
    <div className="flex flex-col items-center gap-2 text-cyan-200">
      <div className="w-16 h-16 rounded-2xl bg-indigo-500/20 border border-cyan-400/40 flex items-center justify-center">
        <Icon className="w-8 h-8 text-cyan-300" />
      </div>
      <span className="font-display font-bold text-base text-white">{item.label}</span>
    </div>
  );
}

export function RockPaperScissorsGame({
  room,
  currentUid,
  players,
}: RockPaperScissorsGameProps) {
  const [submitting, setSubmitting] = useState(false);
  const [rematchBusy, setRematchBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(RPS_ROUND_SECONDS);

  const rps = room.gameState.rps;
  const round = room.gameState.round;
  const isFinished = room.gameState.phase === 'finished' && Boolean(rps?.outcome);

  const p1 = players.find((p) => p.uid === rps?.p1Uid);
  const p2 = players.find((p) => p.uid === rps?.p2Uid);
  const opponentUid = rps ? (currentUid === rps.p1Uid ? rps.p2Uid : rps.p1Uid) : '';

  const myCommit = rps?.commits?.[currentUid];
  const opponentCommit = rps?.commits?.[opponentUid];
  const myReveal = rps?.reveals?.[currentUid];
  const storedSecret = rps ? getStoredRpsSecret(room.code, round, currentUid) : null;
  const myLockedChoice = myReveal?.choice || storedSecret?.choice || null;

  // Countdown tick synced with Firebase server offset
  useEffect(() => {
    if (!rps || isFinished) {
      setSecondsLeft(0);
      return;
    }

    const updateTimer = () => {
      const remaining = Math.max(0, Math.ceil((rps.deadlineAt - getServerNow()) / 1000));
      setSecondsLeft(remaining);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 250);
    return () => clearInterval(interval);
  }, [rps, isFinished]);

  // Automatic secret reveal once both players lock in OR timer expires, plus scheduled timeout resolution
  useEffect(() => {
    if (!rps || isFinished) return;

    const checkAndAdvance = () => {
      const now = getServerNow();
      const bothCommitted = Boolean(rps.commits?.[rps.p1Uid] && rps.commits?.[rps.p2Uid]);
      const timedOut = now >= rps.deadlineAt;

      if ((bothCommitted || timedOut) && myCommit && !myReveal) {
        void revealRpsChoice(room.code, round);
      }

      const bothRevealed = Boolean(rps.reveals?.[rps.p1Uid] && rps.reveals?.[rps.p2Uid]);
      if (bothRevealed || now >= rps.deadlineAt + 800) {
        void resolveRpsRound(room.code);
      }
    };

    checkAndAdvance();

    const now = getServerNow();
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    const msUntilDeadline = rps.deadlineAt - now;

    if (msUntilDeadline > -4000) {
      timers.push(setTimeout(checkAndAdvance, Math.max(0, msUntilDeadline + 50)));
      timers.push(setTimeout(checkAndAdvance, Math.max(0, msUntilDeadline + 850)));
      timers.push(setTimeout(checkAndAdvance, Math.max(0, msUntilDeadline + 3550)));
    }

    const fallbackInterval = setInterval(() => {
      if (getServerNow() >= rps.deadlineAt) {
        checkAndAdvance();
      }
    }, 1000);

    return () => {
      timers.forEach(clearTimeout);
      clearInterval(fallbackInterval);
    };
  }, [rps, isFinished, myCommit, myReveal, room.code, round]);

  if (!rps) return null;

  const handleSelectChoice = async (choice: RpsChoice) => {
    if (isFinished || myCommit || submitting || secondsLeft === 0) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await submitRpsChoice(room.code, round, choice);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to lock in your choice.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePlayAgain = async () => {
    if (!isFinished || rematchBusy) return;
    setErrorMsg(null);
    setRematchBusy(true);
    try {
      await restartRpsRound(room.code);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not start next round.');
    } finally {
      setRematchBusy(false);
    }
  };

  const p1Stats = rps.stats?.[rps.p1Uid] ?? { wins: 0, losses: 0, draws: 0 };
  const p2Stats = rps.stats?.[rps.p2Uid] ?? { wins: 0, losses: 0, draws: 0 };
  const progressPct = Math.min(100, Math.max(0, (secondsLeft / RPS_ROUND_SECONDS) * 100));

  return (
    <div className="space-y-6">
      {/* Player Scoreboard */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {[
          { player: p1, uid: rps.p1Uid, stats: p1Stats },
          { player: p2, uid: rps.p2Uid, stats: p2Stats },
        ].map(({ player, uid, stats }) => {
          const committed = Boolean(rps.commits?.[uid]);
          const isMe = uid === currentUid;
          return (
            <div
              key={uid}
              className={`p-4 rounded-xl border ${
                isMe ? 'bg-indigo-500/10 border-indigo-400/40' : 'bg-[#0B1020] border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-white truncate">
                      {player?.name || 'Player left'}
                    </span>
                    {isMe && <span className="text-xs text-cyan-300">(You)</span>}
                  </div>
                  <p className="text-xs font-mono text-slate-400 tabular-nums mt-0.5">
                    {stats.wins}W · {stats.losses}L · {stats.draws}D
                  </p>
                </div>

                <span className="text-xs font-medium shrink-0">
                  {isFinished ? (
                    <span className="text-slate-300">Round Complete</span>
                  ) : committed ? (
                    <span className="inline-flex items-center gap-1 text-emerald-300">
                      <Lock className="w-3.5 h-3.5" />
                      Locked In
                    </span>
                  ) : (
                    <span className="text-amber-300">Choosing...</span>
                  )}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Countdown Bar (Active Choosing Phase) */}
      {!isFinished && (
        <div className="p-4 rounded-xl bg-[#0B1020] border border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between text-xs sm:text-sm">
            <span className="font-medium text-slate-300">
              Round {round} · Secret Selection Timer
            </span>
            <span
              className={`font-mono font-bold tabular-nums inline-flex items-center gap-1.5 ${
                secondsLeft <= 5 ? 'text-rose-300' : 'text-cyan-300'
              }`}
            >
              <Clock className="w-4 h-4" />
              {secondsLeft}s
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${
                secondsLeft <= 5 ? 'bg-rose-400' : 'bg-gradient-to-r from-indigo-500 to-cyan-400'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="text-xs text-slate-400">
            Choices are cryptographically sealed until both players lock in or the timer reaches zero.
          </p>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm flex items-center gap-2.5"
        >
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Selection Cards OR Simultaneous Reveal */}
      {!isFinished ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {CHOICES.map(({ id, label, beats, Icon }) => {
              const isSelected = myLockedChoice === id;
              const disabled = Boolean(myCommit) || submitting || secondsLeft === 0;

              return (
                <button
                  key={id}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleSelectChoice(id)}
                  className={`p-6 rounded-2xl border text-center flex flex-col items-center gap-3 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                    isSelected
                      ? 'bg-indigo-500/20 border-cyan-400 shadow-lg shadow-cyan-500/10'
                      : disabled
                        ? 'bg-[#0B1020] border-slate-800/70 opacity-50 cursor-not-allowed'
                        : 'bg-[#0B1020] border-slate-800 hover:border-cyan-400/60 hover:bg-[#131C33] cursor-pointer active:scale-[0.98]'
                  }`}
                >
                  <div
                    className={`w-14 h-14 rounded-2xl flex items-center justify-center ${
                      isSelected
                        ? 'bg-cyan-500/25 text-cyan-300 border border-cyan-400/40'
                        : 'bg-[#141D35] text-slate-200 border border-slate-700'
                    }`}
                  >
                    <Icon className="w-7 h-7" />
                  </div>
                  <div>
                    <p className="font-display text-lg font-bold text-white">{label}</p>
                    <p className="text-xs text-slate-400 mt-0.5">{beats}</p>
                  </div>
                  {isSelected && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Locked
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="p-4 rounded-xl bg-[#0B1020] border border-slate-800 text-center">
            {myCommit ? (
              <p className="text-sm text-slate-200">
                Your choice is locked{myLockedChoice ? ` (${myLockedChoice.toUpperCase()})` : ''}.{' '}
                {opponentCommit
                  ? 'Revealing both choices now...'
                  : `Waiting for ${
                      (currentUid === rps.p1Uid ? p2?.name : p1?.name) || 'opponent'
                    } to submit...`}
              </p>
            ) : (
              <p className="text-sm text-slate-400">
                Choose Rock, Paper, or Scissors before the timer expires. Selections cannot be changed once submitted.
              </p>
            )}
          </div>
        </div>
      ) : (
        /* Simultaneous Reveal & Round Outcome */
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center p-6 rounded-2xl bg-[#0B1020] border border-slate-800">
            <div className="flex flex-col items-center gap-3">
              <p className="text-xs font-semibold text-slate-400">
                {p1?.name || 'Player 1'} {rps.p1Uid === currentUid ? '(You)' : ''}
              </p>
              <ChoiceVisual choice={rps.outcome!.p1Choice} />
            </div>

            <div className="text-center py-2">
              <span className="font-mono text-xs font-bold tracking-widest text-slate-500">
                VS
              </span>
            </div>

            <div className="flex flex-col items-center gap-3">
              <p className="text-xs font-semibold text-slate-400">
                {p2?.name || 'Player 2'} {rps.p2Uid === currentUid ? '(You)' : ''}
              </p>
              <ChoiceVisual choice={rps.outcome!.p2Choice} />
            </div>
          </div>

          <div className="p-5 rounded-xl bg-indigo-500/15 border border-indigo-400/40 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-300 flex items-center justify-center shrink-0">
                <Trophy className="w-5 h-5" />
              </div>
              <div>
                <p className="font-display text-lg font-bold text-white">
                  {rps.outcome!.winnerUid === null
                    ? rps.outcome!.resultType === 'double_timeout'
                      ? 'Round Expired — Draw'
                      : "It's a Draw!"
                    : rps.outcome!.winnerUid === currentUid
                      ? 'You Win This Round!'
                      : `${
                          (rps.outcome!.winnerUid === rps.p1Uid ? p1?.name : p2?.name) ||
                          'Opponent'
                        } Wins This Round!`}
                </p>
                <p className="text-xs text-slate-300">{rps.outcome!.reason}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={handlePlayAgain}
              disabled={rematchBusy || players.length < 2}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 hover:from-indigo-400 hover:to-cyan-400 disabled:opacity-50 text-white text-sm font-semibold transition-all cursor-pointer whitespace-nowrap"
            >
              {rematchBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RotateCcw className="w-4 h-4" />
              )}
              Play Again
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
