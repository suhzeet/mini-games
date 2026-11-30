import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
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
        ? `Tie for First: ${winners.map((w) => w.name).join(' & ')}!`
        : `${winners[0]?.name || 'Player'} Wins Quiz Battle!`;

    return (
      <div className="space-y-6">
        <div className="p-6 rounded-2xl bg-gradient-to-r from-indigo-500/20 via-violet-500/15 to-cyan-500/15 border border-indigo-400/40 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/30 text-amber-300 flex items-center justify-center shrink-0">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-cyan-300">
                Final Rankings · {QUIZ_MATCH_LENGTH} Questions Complete
              </p>
              <h2 className="font-display text-2xl font-bold text-white mt-0.5">
                {winnerHeadline}
              </h2>
            </div>
          </div>

          {isHost ? (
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
          ) : (
            <p className="text-xs text-slate-300">
              Waiting for host to start another 10-question match.
            </p>
          )}
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm flex items-center gap-2.5"
          >
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="space-y-3">
          {rankedPlayers.map((player, rankIdx) => {
            const pts = quiz.scores?.[player.uid] ?? 0;
            const isTop = pts === topScore;
            return (
              <div
                key={player.uid}
                className={`p-4 rounded-xl border flex items-center justify-between gap-4 ${
                  isTop
                    ? 'bg-amber-500/10 border-amber-400/40'
                    : 'bg-[#0B1020] border-slate-800'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span
                    className={`w-9 h-9 rounded-xl font-mono font-bold text-sm flex items-center justify-center shrink-0 tabular-nums ${
                      rankIdx === 0
                        ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    #{rankIdx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white truncate">{player.name}</span>
                      {player.uid === currentUid && (
                        <span className="text-xs text-cyan-300">(You)</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 tabular-nums">
                      {pts / 10} of {QUIZ_MATCH_LENGTH} correct
                    </p>
                  </div>
                </div>

                <span className="font-mono text-lg font-bold text-cyan-300 tabular-nums shrink-0">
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
      <div className="p-8 text-center text-slate-400 text-sm">
        Loading quiz question...
      </div>
    );
  }

  const timerPct =
    phase === 'question'
      ? Math.min(100, Math.max(0, (secondsLeft / QUIZ_QUESTION_SECONDS) * 100))
      : 0;

  return (
    <div className="space-y-6">
      {/* Top Question Progress & Timer */}
      <div className="p-4 rounded-xl bg-[#0B1020] border border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-300 tabular-nums">
            <span className="font-mono font-bold text-white">
              Question {qIdx + 1} / {QUIZ_MATCH_LENGTH}
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-cyan-300 font-medium">{currentQuestion.category}</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="capitalize text-slate-400">{currentQuestion.difficulty}</span>
          </div>

          <span
            className={`font-mono text-sm font-bold tabular-nums inline-flex items-center gap-1.5 ${
              phase === 'question' && secondsLeft <= 5 ? 'text-rose-300' : 'text-cyan-300'
            }`}
          >
            <Clock className="w-4 h-4" />
            {phase === 'question' ? `${secondsLeft}s` : `Next in ${secondsLeft}s`}
          </span>
        </div>

        {phase === 'question' && (
          <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${
                secondsLeft <= 5 ? 'bg-rose-400' : 'bg-gradient-to-r from-indigo-500 to-cyan-400'
              }`}
              style={{ width: `${timerPct}%` }}
            />
          </div>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm flex items-center gap-2.5"
        >
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Question Prompt */}
      <div className="p-6 rounded-2xl bg-[#0B1020] border border-slate-800 space-y-5">
        <h2 className="font-display text-xl sm:text-2xl font-bold text-white leading-snug">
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
              'bg-[#111829] border-slate-800 hover:border-cyan-400/60 hover:bg-[#162038] text-slate-100';

            if (isReveal) {
              if (isCorrect) {
                cardStyle = 'bg-emerald-500/15 border-emerald-400 text-emerald-100';
              } else if (isSelected && !isCorrect) {
                cardStyle = 'bg-rose-500/15 border-rose-400 text-rose-100';
              } else {
                cardStyle = 'bg-[#0E1424] border-slate-800/70 text-slate-400 opacity-75';
              }
            } else if (isSelected) {
              cardStyle = 'bg-indigo-500/20 border-cyan-400 text-white';
            } else if (mySubmission) {
              cardStyle = 'bg-[#0E1424] border-slate-800/70 text-slate-400 opacity-70';
            }

            return (
              <button
                key={idx}
                type="button"
                disabled={disabled}
                onClick={() => handleSelectOption(idx)}
                className={`p-4 rounded-xl border text-left flex items-center justify-between gap-3 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${cardStyle} ${
                  disabled ? 'cursor-default' : 'cursor-pointer active:scale-[0.99]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-[#080D1A] border border-slate-700 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                    {OPTION_LETTERS[idx]}
                  </span>
                  <span className="text-sm sm:text-base font-medium leading-snug">
                    {optionText}
                  </span>
                </div>

                {submittingIdx === idx ? (
                  <Loader2 className="w-4 h-4 animate-spin text-cyan-300 shrink-0" />
                ) : isReveal && isCorrect ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                ) : isReveal && isSelected && !isCorrect ? (
                  <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                ) : !isReveal && isSelected ? (
                  <Lock className="w-4 h-4 text-cyan-300 shrink-0" />
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Reveal Explanation */}
        {phase === 'reveal' && (
          <div className="p-4 rounded-xl bg-indigo-500/10 border border-indigo-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-emerald-300">
                Correct Answer: {OPTION_LETTERS[currentQuestion.correctIndex]} —{' '}
                {currentQuestion.options[currentQuestion.correctIndex]}
              </p>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {currentQuestion.explanation}
              </p>
            </div>

            {isHost && (
              <button
                type="button"
                onClick={() => void advanceQuizPhase(room.code, true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {qIdx + 1 >= QUIZ_MATCH_LENGTH ? 'View Final Results' : 'Next Question'}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Live Player Status & Leaderboard */}
      <div className="p-4 rounded-xl bg-[#0B1020] border border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
            <Award className="w-4 h-4 text-cyan-400" />
            Live Leaderboard & Submission Status
          </h3>
          <span className="text-xs text-slate-400 tabular-nums">
            +10 pts per correct answer
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {rankedPlayers.map((player) => {
            const sub = currentAnswers[player.uid];
            const score = quiz.scores?.[player.uid] ?? 0;
            const gotRight =
              phase === 'reveal' && sub && sub.selectedIndex === currentQuestion.correctIndex;

            return (
              <div
                key={player.uid}
                className="px-3.5 py-2.5 rounded-lg bg-[#111829] border border-slate-800 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-semibold text-white truncate">
                      {player.name}
                    </span>
                    {player.uid === currentUid && (
                      <span className="text-xs text-cyan-300">(You)</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {phase === 'question' ? (
                      sub ? (
                        <span className="text-emerald-300">Submitted</span>
                      ) : (
                        <span className="text-amber-300">Waiting...</span>
                      )
                    ) : gotRight ? (
                      <span className="text-emerald-300">+10 pts</span>
                    ) : (
                      <span className="text-slate-400">+0 pts</span>
                    )}
                  </p>
                </div>

                <span className="font-mono text-sm font-bold text-cyan-300 tabular-nums shrink-0">
                  {score} pts
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
