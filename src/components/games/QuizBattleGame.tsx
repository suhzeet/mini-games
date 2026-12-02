import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  Lock,
  RotateCcw,
  Trophy,
  XCircle,
} from 'lucide-react';
import { QUIZ_QUESTIONS_BY_ID } from '../../data/quizQuestions';
import { getServerNow } from '../../lib/firebase';
import { advanceQuizPhase, restartQuizBattle, submitQuizAnswer } from '../../lib/gameService';
import { QUIZ_MATCH_LENGTH, QUIZ_QUESTION_SECONDS } from '../../lib/gameEngines';
import { PlayerInfo, RoomData } from '../../types/game';

interface QuizBattleGameProps {
  room: RoomData;
  currentUid: string;
  players: PlayerInfo[];
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export function QuizBattleGame({ room, currentUid, players }: QuizBattleGameProps) {
  const [submittingIdx, setSubmittingIdx] = useState<number | null>(null);
  const [rematchBusy, setRematchBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(QUIZ_QUESTION_SECONDS);

  const quiz = room.gameState.quiz;
  const phase = room.gameState.phase; // 'question' | 'reveal' | 'leaderboard'
  const isHost = room.hostId === currentUid;

  const qIdx = quiz?.currentIndex ?? 0;
  const currentQuestion = quiz ? QUIZ_QUESTIONS_BY_ID[quiz.questionIds[qIdx]] : undefined;
  const currentAnswers = quiz?.answers?.[String(qIdx)] || {};
  const mySubmission = currentAnswers[currentUid];

  // Live countdown timer for question and reveal screens
  useEffect(() => {
    if (!quiz || phase === 'leaderboard') {
      setSecondsLeft(0);
      return;
    }
    const deadline = phase === 'question' ? quiz.questionDeadlineAt : quiz.revealDeadlineAt;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((deadline - getServerNow()) / 1000));
      setSecondsLeft(remaining);
    };
    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [quiz, phase]);

  // Synchronized phase advancement when everyone answers OR timer expires
  useEffect(() => {
    if (!quiz || phase === 'leaderboard') return;

    const tryAdvance = () => {
      const now = getServerNow();
      if (phase === 'question') {
        const allAnswered =
          players.length > 0 && players.every((p) => Boolean(currentAnswers[p.uid]));
        if (allAnswered || now >= quiz.questionDeadlineAt) {
          void advanceQuizPhase(room.code);
        }
      } else if (phase === 'reveal') {
        if (now >= quiz.revealDeadlineAt) {
          void advanceQuizPhase(room.code);
        }
      }
    };

    tryAdvance();

    const deadline = phase === 'question' ? quiz.questionDeadlineAt : quiz.revealDeadlineAt;
    const msLeft = deadline - getServerNow();
    const timer =
      msLeft > -2000 ? setTimeout(tryAdvance, Math.max(0, msLeft + 80)) : undefined;

    const retryInterval = setInterval(() => {
      if (getServerNow() >= deadline) {
        tryAdvance();
      }
    }, 1000);

    return () => {
      if (timer) clearTimeout(timer);
      clearInterval(retryInterval);
    };
  }, [quiz, phase, players, currentAnswers, room.code]);

  if (!quiz) return null;

  const handleSelectOption = async (optionIdx: number) => {
    if (phase !== 'question' || mySubmission || submittingIdx !== null || secondsLeft === 0) {
      return;
    }
    setErrorMsg(null);
    setSubmittingIdx(optionIdx);
    try {
      await submitQuizAnswer(room.code, qIdx, optionIdx);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit answer.');
    } finally {
      setSubmittingIdx(null);
    }
  };

  const handlePlayAgain = async () => {
    if (!isHost || rematchBusy) return;
    setErrorMsg(null);
    setRematchBusy(true);
    try {
      await restartQuizBattle(room.code);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not restart Quiz Battle.');
    } finally {
      setRematchBusy(false);
    }
  };

  const rankedPlayers = [...players].sort((a, b) => {
    const scoreDiff = (quiz.scores?.[b.uid] ?? 0) - (quiz.scores?.[a.uid] ?? 0);
    if (scoreDiff !== 0) return scoreDiff;
    return a.seatIndex - b.seatIndex;
  });

  // Final Leaderboard Screen
  if (phase === 'leaderboard') {
    const topScore = rankedPlayers[0] ? quiz.scores?.[rankedPlayers[0].uid] ?? 0 : 0;
    const winners = rankedPlayers.filter((p) => (quiz.scores?.[p.uid] ?? 0) === topScore);
    const winnerHeadline =
      winners.length > 1
        ? `Tie: ${winners.map((w) => w.name).join(' & ')}`
        : `${winners[0]?.name || 'Player'} Wins!`;

    return (
      <div className="space-y-5">
        <div className="p-5 rounded-xl bg-[#EEF2FF] border border-[#6366F1]/40 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-white border border-[#E5E7EB] text-[#6366F1] flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#6366F1]">Final Results</p>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#171717]">
                {winnerHeadline}
              </h2>
            </div>
          </div>

          {isHost ? (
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
          ) : (
            <p className="text-xs text-[#737373]">Waiting for host to start a rematch.</p>
          )}
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="space-y-2.5">
          {rankedPlayers.map((player, rankIdx) => {
            const pts = quiz.scores?.[player.uid] ?? 0;
            const isTop = pts === topScore;
            return (
              <div
                key={player.uid}
                className={`p-3.5 rounded-xl border flex items-center justify-between gap-4 ${
                  isTop ? 'bg-[#EEF2FF]/60 border-[#6366F1]/40' : 'bg-[#F8FAFC] border-[#E5E7EB]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-8 h-8 rounded-lg font-mono font-bold text-xs flex items-center justify-center shrink-0 tabular-nums ${
                      rankIdx === 0
                        ? 'bg-[#6366F1] text-white'
                        : 'bg-white border border-[#E5E7EB] text-[#737373]'
                    }`}
                  >
                    #{rankIdx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-sm text-[#171717] truncate">
                        {player.name}
                      </span>
                      {player.uid === currentUid && (
                        <span className="text-xs text-[#6366F1]">(You)</span>
                      )}
                    </div>
                    <p className="text-xs text-[#737373] tabular-nums">
                      {pts / 10} / {QUIZ_MATCH_LENGTH} correct
                    </p>
                  </div>
                </div>

                <span className="font-mono text-base font-bold text-[#171717] tabular-nums shrink-0">
                  {pts} pts
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (!currentQuestion) {
    return (
      <div className="p-8 text-center text-[#737373] text-sm">
        Loading question...
      </div>
    );
  }

  const timerPct =
    phase === 'question'
      ? Math.min(100, Math.max(0, (secondsLeft / QUIZ_QUESTION_SECONDS) * 100))
      : 0;

  return (
    <div className="space-y-5">
      {/* Compact Question Progress & Timer */}
      <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] space-y-2">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs sm:text-sm text-[#737373] tabular-nums">
            <span className="font-mono font-semibold text-[#171717]">
              {qIdx + 1} / {QUIZ_MATCH_LENGTH}
            </span>
            <span aria-hidden="true">·</span>
            <span>{currentQuestion.category}</span>
          </div>

          <span
            className={`font-mono text-sm font-bold tabular-nums inline-flex items-center gap-1.5 ${
              phase === 'question' && secondsLeft <= 5 ? 'text-rose-600' : 'text-[#6366F1]'
            }`}
          >
            <Clock className="w-4 h-4" />
            {phase === 'question' ? `${secondsLeft}s` : `Next ${secondsLeft}s`}
          </span>
        </div>

        {phase === 'question' && (
          <div className="h-1.5 rounded-full bg-[#E5E7EB] overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${
                secondsLeft <= 5 ? 'bg-rose-500' : 'bg-[#6366F1]'
              }`}
              style={{ width: `${timerPct}%` }}
            />
          </div>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Question Prompt & Options */}
      <div className="space-y-4">
        <h2 className="font-display text-lg sm:text-2xl font-bold text-[#171717] leading-snug">
          {currentQuestion.question}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {currentQuestion.options.map((optionText, idx) => {
            const isSelected = mySubmission?.selectedIndex === idx;
            const isCorrect = currentQuestion.correctIndex === idx;
            const isReveal = phase === 'reveal';
            const disabled =
              isReveal || Boolean(mySubmission) || submittingIdx !== null || secondsLeft === 0;

            let cardStyle =
              'bg-white border-[#E5E7EB] hover:border-[#6366F1]/60 hover:bg-[#F8FAFC] text-[#171717]';

            if (isReveal) {
              if (isCorrect) {
                cardStyle = 'bg-emerald-50 border-emerald-500 text-emerald-950';
              } else if (isSelected && !isCorrect) {
                cardStyle = 'bg-rose-50 border-rose-400 text-rose-950';
              } else {
                cardStyle = 'bg-[#F8FAFC] border-[#E5E7EB] text-[#737373] opacity-75';
              }
            } else if (isSelected) {
              cardStyle = 'bg-[#EEF2FF] border-[#6366F1] text-[#171717]';
            } else if (mySubmission) {
              cardStyle = 'bg-[#F8FAFC] border-[#E5E7EB] text-[#737373] opacity-70';
            }

            return (
              <button
                key={idx}
                type="button"
                disabled={disabled}
                onClick={() => handleSelectOption(idx)}
                className={`p-3.5 sm:p-4 rounded-xl border text-left flex items-center justify-between gap-3 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] ${cardStyle} ${
                  disabled ? 'cursor-default' : 'cursor-pointer active:scale-[0.99]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-[#F8FAFC] border border-[#E5E7EB] font-mono text-xs font-bold text-[#171717] flex items-center justify-center shrink-0">
                    {OPTION_LETTERS[idx]}
                  </span>
                  <span className="text-sm sm:text-base font-medium leading-snug">
                    {optionText}
                  </span>
                </div>

                {submittingIdx === idx ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#6366F1] shrink-0" />
                ) : isReveal && isCorrect ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                ) : isReveal && isSelected && !isCorrect ? (
                  <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                ) : !isReveal && isSelected ? (
                  <Lock className="w-4 h-4 text-[#6366F1] shrink-0" />
                ) : null}
              </button>
            );
          })}
        </div>

        {phase === 'reveal' && (
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-emerald-700">
                Answer: {OPTION_LETTERS[currentQuestion.correctIndex]} —{' '}
                {currentQuestion.options[currentQuestion.correctIndex]}
              </p>
              <p className="text-xs sm:text-sm text-[#737373]">
                {currentQuestion.explanation}
              </p>
            </div>

            {isHost && (
              <button
                type="button"
                onClick={() => void advanceQuizPhase(room.code, true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {qIdx + 1 >= QUIZ_MATCH_LENGTH ? 'Final Results' : 'Next Question'}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Compact Scores */}
      <div className="pt-3 border-t border-[#E5E7EB]">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {rankedPlayers.map((player) => {
            const sub = currentAnswers[player.uid];
            const score = quiz.scores?.[player.uid] ?? 0;
            const gotRight =
              phase === 'reveal' && sub && sub.selectedIndex === currentQuestion.correctIndex;

            return (
              <div
                key={player.uid}
                className="px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#171717] truncate">
                    {player.name}
                  </p>
                  <p className="text-[11px] text-[#737373]">
                    {phase === 'question'
                      ? sub
                        ? 'Locked'
                        : 'Waiting'
                      : gotRight
                        ? '+10'
                        : '+0'}
                  </p>
                </div>
                <span className="font-mono text-xs font-bold text-[#6366F1] tabular-nums shrink-0">
                  {score}
                </span>
              </div>
            );
          })}
        </div>
        <p className="text-xs text-[#737373] mt-3 text-center">
          +10 points per correct answer · Advances when everyone answers or the timer expires.
        </p>
      </div>
    </div>
  );
}
