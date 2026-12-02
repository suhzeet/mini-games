import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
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
  Icon: typeof Hand;
}> = [
  { id: 'rock', label: 'Rock', Icon: Hand },
  { id: 'paper', label: 'Paper', Icon: FileText },
  { id: 'scissors', label: 'Scissors', Icon: Scissors },
];

function ChoiceVisual({ choice }: { choice: RpsChoice | 'timeout' }) {
  if (choice === 'timeout') {
    return (
      <div className="flex flex-col items-center gap-2 text-rose-600">
        <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center">
          <Clock className="w-7 h-7" />
        </div>
        <span className="font-display font-bold text-sm">Timed Out</span>
      </div>
    );
  }

  const item = CHOICES.find((c) => c.id === choice)!;
  const Icon = item.Icon;
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="w-16 h-16 rounded-2xl bg-[#EEF2FF] border border-[#6366F1]/40 flex items-center justify-center">
        <Icon className="w-7 h-7 text-[#6366F1]" />
      </div>
      <span className="font-display font-bold text-sm text-[#171717]">{item.label}</span>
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
    <div className="space-y-5">
      {/* Player Scoreboard */}
      <div className="grid grid-cols-2 gap-3">
        {[
          { player: p1, uid: rps.p1Uid, stats: p1Stats },
          { player: p2, uid: rps.p2Uid, stats: p2Stats },
        ].map(({ player, uid, stats }) => {
          const committed = Boolean(rps.commits?.[uid]);
          const isMe = uid === currentUid;
          return (
            <div
              key={uid}
              className={`p-3.5 rounded-xl border ${
                isMe ? 'bg-[#EEF2FF]/60 border-[#6366F1]/40' : 'bg-[#F8FAFC] border-[#E5E7EB]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="font-semibold text-sm text-[#171717] truncate">
                      {player?.name || 'Left'}
                    </span>
                    {isMe && <span className="text-xs text-[#6366F1] shrink-0">(You)</span>}
                  </div>
                  <p className="text-xs font-mono text-[#737373] tabular-nums mt-0.5">
                    {stats.wins}W · {stats.losses}L · {stats.draws}D
                  </p>
                </div>

                <span className="text-xs font-medium shrink-0">
                  {isFinished ? null : committed ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <Lock className="w-3.5 h-3.5" />
                      Ready
                    </span>
                  ) : (
                    <span className="text-[#737373]">Picking</span>
                  )}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Compact Timer Bar */}
      {!isFinished && (
        <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] space-y-2">
          <div className="flex items-center justify-between text-xs sm:text-sm">
            <span className="font-medium text-[#737373]">Round {round}</span>
            <span
              className={`font-mono font-bold tabular-nums inline-flex items-center gap-1.5 ${
                secondsLeft <= 5 ? 'text-rose-600' : 'text-[#6366F1]'
              }`}
            >
              <Clock className="w-4 h-4" />
              {secondsLeft}s
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-[#E5E7EB] overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${
                secondsLeft <= 5 ? 'bg-rose-500' : 'bg-[#6366F1]'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Selection Cards OR Simultaneous Reveal */}
      {!isFinished ? (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            {CHOICES.map(({ id, label, Icon }) => {
              const isSelected = myLockedChoice === id;
              const disabled = Boolean(myCommit) || submitting || secondsLeft === 0;

              return (
                <button
                  key={id}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleSelectChoice(id)}
                  className={`p-4 sm:p-6 rounded-2xl border text-center flex flex-col items-center gap-3 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] ${
                    isSelected
                      ? 'bg-[#EEF2FF] border-[#6366F1] ring-2 ring-[#6366F1]/20'
                      : disabled
                        ? 'bg-[#F8FAFC] border-[#E5E7EB] opacity-50 cursor-not-allowed'
                        : 'bg-white border-[#E5E7EB] hover:border-[#6366F1]/60 hover:bg-[#F8FAFC] cursor-pointer active:scale-[0.98]'
                  }`}
                >
                  <div
                    className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center ${
                      isSelected
                        ? 'bg-[#6366F1] text-white'
                        : 'bg-[#F8FAFC] text-[#171717] border border-[#E5E7EB]'
                    }`}
                  >
                    <Icon className="w-6 h-6 sm:w-7 sm:h-7" />
                  </div>
                  <span className="font-display text-sm sm:text-base font-bold text-[#171717]">
                    {label}
                  </span>
                  {isSelected && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#6366F1]">
                      <Check className="w-3.5 h-3.5" />
                      Locked
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="text-center space-y-1">
            <p className="text-xs sm:text-sm text-[#737373]">
              {myCommit
                ? opponentCommit
                  ? 'Revealing choices...'
                  : `Waiting for ${
                      (currentUid === rps.p1Uid ? p2?.name : p1?.name) || 'opponent'
                    } to pick...`
                : 'Pick Rock, Paper, or Scissors before the timer ends.'}
            </p>
            <p className="text-xs text-[#737373]/80">
              Rock crushes Scissors · Paper covers Rock · Scissors cuts Paper
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-4 items-center p-5 sm:p-6 rounded-2xl bg-[#F8FAFC] border border-[#E5E7EB]">
            <div className="flex flex-col items-center gap-2.5">
              <p className="text-xs font-medium text-[#737373] truncate max-w-full">
                {p1?.name || 'Player 1'} {rps.p1Uid === currentUid ? '(You)' : ''}
              </p>
              <ChoiceVisual choice={rps.outcome!.p1Choice} />
            </div>

            <div className="text-center">
              <span className="font-mono text-xs font-bold tracking-widest text-[#737373]">
                VS
              </span>
            </div>

            <div className="flex flex-col items-center gap-2.5">
              <p className="text-xs font-medium text-[#737373] truncate max-w-full">
                {p2?.name || 'Player 2'} {rps.p2Uid === currentUid ? '(You)' : ''}
              </p>
              <ChoiceVisual choice={rps.outcome!.p2Choice} />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#EEF2FF] border border-[#6366F1]/40 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white border border-[#E5E7EB] text-[#6366F1] flex items-center justify-center shrink-0">
                <Trophy className="w-4.5 h-4.5" />
              </div>
              <div>
                <p className="font-display text-base sm:text-lg font-bold text-[#171717]">
                  {rps.outcome!.winnerUid === null
                    ? rps.outcome!.resultType === 'double_timeout'
                      ? 'Round Expired — Draw'
                      : "It's a Draw!"
                    : rps.outcome!.winnerUid === currentUid
                      ? 'You Win!'
                      : `${
                          (rps.outcome!.winnerUid === rps.p1Uid ? p1?.name : p2?.name) ||
                          'Opponent'
                        } Wins!`}
                </p>
                <p className="text-xs text-[#737373]">{rps.outcome!.reason}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={handlePlayAgain}
              disabled={rematchBusy || players.length < 2}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              {rematchBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RotateCcw className="w-4 h-4" />
              )}
              Rematch
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
