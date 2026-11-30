import { useState } from 'react';
import { AlertCircle, Circle, Loader2, RotateCcw, Trophy, Wifi, WifiOff, X as XIcon } from 'lucide-react';
import { makeTicTacToeMove, restartTicTacToe } from '../../lib/gameService';
import { PlayerInfo, RoomData } from '../../types/game';

interface TicTacToeGameProps {
  room: RoomData;
  currentUid: string;
  players: PlayerInfo[];
}

export function TicTacToeGame({ room, currentUid, players }: TicTacToeGameProps) {
  const [busyCell, setBusyCell] = useState<number | null>(null);
  const [rematchBusy, setRematchBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const ttt = room.gameState.ttt;
  if (!ttt) return null;

  const playerX = players.find((p) => p.uid === ttt.playerXUid);
  const playerO = players.find((p) => p.uid === ttt.playerOUid);
  const isFinished = room.gameState.phase === 'finished' || ttt.winnerSymbol !== null;
  const isMyTurn = !isFinished && ttt.currentTurnUid === currentUid;
  const mySymbol =
    currentUid === ttt.playerXUid ? 'X' : currentUid === ttt.playerOUid ? 'O' : null;
  const winningSet = new Set(ttt.winningLine || []);

  const handleCellClick = async (idx: number) => {
    if (isFinished || !isMyTurn || ttt.board[idx] !== '-' || busyCell !== null) return;
    setErrorMsg(null);
    setBusyCell(idx);
    try {
      await makeTicTacToeMove(room.code, idx);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to place your mark.');
    } finally {
      setBusyCell(null);
    }
  };

  const handleRematch = async () => {
    if (!isFinished || rematchBusy) return;
    setErrorMsg(null);
    setRematchBusy(true);
    try {
      await restartTicTacToe(room.code);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not start rematch.');
    } finally {
      setRematchBusy(false);
    }
  };

  const renderResultBanner = () => {
    if (!isFinished) {
      const turnPlayer = ttt.currentTurnUid === ttt.playerXUid ? playerX : playerO;
      const turnSymbol = ttt.currentTurnUid === ttt.playerXUid ? 'X' : 'O';
      return (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between gap-4 ${
            isMyTurn
              ? 'bg-cyan-500/10 border-cyan-400/40 text-cyan-100'
              : 'bg-[#0B1020] border-slate-800 text-slate-300'
          }`}
        >
          <div className="flex items-center gap-3">
            <span
              className={`w-8 h-8 rounded-lg flex items-center justify-center font-display font-bold text-sm ${
                turnSymbol === 'X'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/30'
                  : 'bg-violet-500/20 text-violet-300 border border-violet-400/30'
              }`}
            >
              {turnSymbol}
            </span>
            <div>
              <p className="text-sm font-semibold text-white">
                {isMyTurn ? 'Your Turn' : `${turnPlayer?.name || 'Opponent'}'s Turn`}
              </p>
              <p className="text-xs text-slate-400">
                {isMyTurn
                  ? `Select any empty square to place ${mySymbol}.`
                  : `Waiting for ${turnPlayer?.name || 'opponent'} to place ${turnSymbol}.`}
              </p>
            </div>
          </div>
          <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
            Round {room.gameState.round}
          </span>
        </div>
      );
    }

    const winnerName =
      ttt.winnerSymbol === 'X'
        ? playerX?.name || 'Player X'
        : ttt.winnerSymbol === 'O'
          ? playerO?.name || 'Player O'
          : null;

    const resultTitle =
      ttt.winnerSymbol === 'draw'
        ? "It's a draw!"
        : ttt.winnerSymbol === 'X'
          ? `Player X wins! (${winnerName})`
          : `Player O wins! (${winnerName})`;

    return (
      <div className="p-4 sm:p-5 rounded-xl bg-indigo-500/15 border border-indigo-400/40 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-300 flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <p className="font-display text-lg font-bold text-white">{resultTitle}</p>
            <p className="text-xs text-slate-300">
              {ttt.winnerSymbol === 'draw'
                ? 'All 9 squares filled with no three-in-a-row.'
                : `${winnerName} connected three ${ttt.winnerSymbol} marks in a row.`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRematch}
          disabled={rematchBusy || players.length < 2}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 hover:from-indigo-400 hover:to-cyan-400 disabled:opacity-50 text-white text-sm font-semibold transition-all cursor-pointer whitespace-nowrap"
        >
          {rematchBusy ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <RotateCcw className="w-4 h-4" />
          )}
          Play Rematch
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Player Cards + Symbols + Session Record */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {[
          { player: playerX, uid: ttt.playerXUid, symbol: 'X' as const },
          { player: playerO, uid: ttt.playerOUid, symbol: 'O' as const },
        ].map(({ player, uid, symbol }) => {
          const stats = ttt.stats?.[uid] ?? { wins: 0, losses: 0, draws: 0 };
          const isTurn = !isFinished && ttt.currentTurnUid === uid;
          const isMe = uid === currentUid;
          const isCyan = symbol === 'X';

          return (
            <div
              key={uid}
              className={`p-4 rounded-xl border transition-colors ${
                isTurn
                  ? isCyan
                    ? 'bg-cyan-500/10 border-cyan-400/50'
                    : 'bg-violet-500/10 border-violet-400/50'
                  : 'bg-[#0B1020] border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center font-display font-bold text-lg shrink-0 ${
                      isCyan
                        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/30'
                        : 'bg-violet-500/20 text-violet-300 border border-violet-400/30'
                    }`}
                  >
                    {symbol}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-white truncate">
                        {player?.name || 'Player left'}
                      </span>
                      {isMe && <span className="text-xs text-cyan-300">(You)</span>}
                    </div>
                    <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
                      {stats.wins}W · {stats.losses}L · {stats.draws}D
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  {player ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium">
                      {player.connected ? (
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
                  ) : (
                    <span className="text-xs text-rose-300">Left</span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Turn / Result Banner */}
      {renderResultBanner()}

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm flex items-center gap-2.5"
        >
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 3x3 Board */}
      <div className="flex flex-col items-center py-2">
        <div
          role="grid"
          aria-label="Tic Tac Toe 3 by 3 board"
          className="grid grid-cols-3 gap-3 w-full max-w-[340px] sm:max-w-[380px] p-4 rounded-2xl bg-[#0B1020] border border-slate-800"
        >
          {ttt.board.split('').map((cell, idx) => {
            const occupied = cell !== '-';
            const isWinCell = winningSet.has(idx);
            const canClick = !isFinished && isMyTurn && !occupied && busyCell === null;

            return (
              <button
                key={idx}
                type="button"
                disabled={!canClick}
                onClick={() => handleCellClick(idx)}
                aria-label={`Square ${idx + 1}${occupied ? `, ${cell}` : ', empty'}`}
                className={`aspect-square rounded-xl border flex items-center justify-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  isWinCell
                    ? cell === 'X'
                      ? 'bg-cyan-500/25 border-cyan-300 shadow-lg shadow-cyan-500/20 scale-[1.02]'
                      : 'bg-violet-500/25 border-violet-300 shadow-lg shadow-violet-500/20 scale-[1.02]'
                    : occupied
                      ? 'bg-[#131C33] border-slate-700/80'
                      : canClick
                        ? 'bg-[#111829] border-slate-700 hover:border-cyan-400/60 hover:bg-[#162038] cursor-pointer active:scale-95'
                        : 'bg-[#0E1525] border-slate-800/80 cursor-default'
                }`}
              >
                {busyCell === idx ? (
                  <Loader2 className="w-7 h-7 animate-spin text-cyan-300" />
                ) : cell === 'X' ? (
                  <XIcon className="w-11 h-11 sm:w-12 sm:h-12 text-cyan-300 stroke-[2.6]" />
                ) : cell === 'O' ? (
                  <Circle className="w-10 h-10 sm:w-11 sm:h-11 text-violet-300 stroke-[2.6]" />
                ) : null}
              </button>
            );
          })}
        </div>

        <p className="text-xs text-slate-400 mt-4 text-center">
          Alternate placing X and O. Connect 3 in a row horizontally, vertically, or diagonally to win.
        </p>
      </div>
    </div>
  );
}
