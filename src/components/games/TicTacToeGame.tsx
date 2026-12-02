import { useState } from 'react';
import { AlertCircle, Circle, Loader2, RotateCcw, Trophy, X as XIcon } from 'lucide-react';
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

  const renderStatusBanner = () => {
    if (!isFinished) {
      const turnPlayer = ttt.currentTurnUid === ttt.playerXUid ? playerX : playerO;
      const turnSymbol = ttt.currentTurnUid === ttt.playerXUid ? 'X' : 'O';
      return (
        <div
          className={`px-4 py-3 rounded-xl border flex items-center justify-between gap-3 ${
            isMyTurn
              ? 'bg-[#EEF2FF] border-[#6366F1]/40 text-[#171717]'
              : 'bg-[#F8FAFC] border-[#E5E7EB] text-[#737373]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span
              className={`w-7 h-7 rounded-lg flex items-center justify-center font-display font-bold text-sm ${
                turnSymbol === 'X'
                  ? 'bg-[#6366F1] text-white'
                  : 'bg-[#171717] text-white'
              }`}
            >
              {turnSymbol}
            </span>
            <p className="text-sm font-semibold text-[#171717]">
              {isMyTurn ? 'Your Turn' : `${turnPlayer?.name || 'Opponent'}'s Turn`}
            </p>
          </div>
          <span className="font-mono text-xs text-[#737373] tabular-nums shrink-0">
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
        : `${winnerName} wins!`;

    return (
      <div className="p-4 rounded-xl bg-[#EEF2FF] border border-[#6366F1]/40 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-white border border-[#E5E7EB] text-[#6366F1] flex items-center justify-center shrink-0">
            <Trophy className="w-4.5 h-4.5" />
          </div>
          <div>
            <p className="font-display text-base sm:text-lg font-bold text-[#171717]">
              {resultTitle}
            </p>
            <p className="text-xs text-[#737373]">
              {ttt.winnerSymbol === 'draw' ? 'Board full' : `${ttt.winnerSymbol} connected 3 in a row`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRematch}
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
    );
  };

  return (
    <div className="space-y-5">
      {/* Player Scores */}
      <div className="grid grid-cols-2 gap-3">
        {[
          { player: playerX, uid: ttt.playerXUid, symbol: 'X' as const },
          { player: playerO, uid: ttt.playerOUid, symbol: 'O' as const },
        ].map(({ player, uid, symbol }) => {
          const stats = ttt.stats?.[uid] ?? { wins: 0, losses: 0, draws: 0 };
          const isTurn = !isFinished && ttt.currentTurnUid === uid;
          const isMe = uid === currentUid;
          const isX = symbol === 'X';

          return (
            <div
              key={uid}
              className={`p-3.5 rounded-xl border transition-colors ${
                isTurn
                  ? 'bg-[#EEF2FF]/60 border-[#6366F1]/50'
                  : 'bg-[#F8FAFC] border-[#E5E7EB]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center font-display font-bold text-sm shrink-0 ${
                    isX ? 'bg-[#6366F1] text-white' : 'bg-[#171717] text-white'
                  }`}
                >
                  {symbol}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="font-semibold text-sm text-[#171717] truncate">
                      {player?.name || 'Left'}
                    </span>
                    {isMe && <span className="text-xs text-[#6366F1] shrink-0">(You)</span>}
                  </div>
                  <p className="text-xs text-[#737373] font-mono tabular-nums">
                    {stats.wins}W · {stats.losses}L · {stats.draws}D
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Turn / Result Banner */}
      {renderStatusBanner()}

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Centered 3x3 Board */}
      <div className="flex flex-col items-center py-2">
        <div
          role="grid"
          aria-label="Tic Tac Toe 3 by 3 board"
          className="grid grid-cols-3 gap-2.5 sm:gap-3 w-full max-w-[320px] sm:max-w-[360px] p-3 sm:p-4 rounded-2xl bg-[#F8FAFC] border border-[#E5E7EB]"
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
                className={`aspect-square rounded-xl border flex items-center justify-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] ${
                  isWinCell
                    ? 'bg-[#EEF2FF] border-[#6366F1] ring-2 ring-[#6366F1]/25'
                    : occupied
                      ? 'bg-white border-[#E5E7EB]'
                      : canClick
                        ? 'bg-white border-[#E5E7EB] hover:border-[#6366F1]/60 hover:bg-[#EEF2FF]/30 cursor-pointer active:scale-[0.97]'
                        : 'bg-white/70 border-[#E5E7EB] cursor-default'
                }`}
              >
                {busyCell === idx ? (
                  <Loader2 className="w-6 h-6 animate-spin text-[#6366F1]" />
                ) : cell === 'X' ? (
                  <XIcon className="w-10 h-10 sm:w-12 sm:h-12 text-[#6366F1] stroke-[2.6]" />
                ) : cell === 'O' ? (
                  <Circle className="w-9 h-9 sm:w-11 sm:h-11 text-[#171717] stroke-[2.6]" />
                ) : null}
              </button>
            );
          })}
        </div>

        <p className="text-xs text-[#737373] mt-3.5 text-center">
          Take turns placing X and O. Connect 3 in a row horizontally, vertically, or diagonally to win.
        </p>
      </div>
    </div>
  );
}
