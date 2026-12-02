import { useState } from 'react';
import { AlertCircle, ArrowDown, Loader2, RotateCcw, Trophy } from 'lucide-react';
import {
  C4_COLS,
  C4_ROWS,
  findAvailableConnectFourRow,
} from '../../lib/gameEngines';
import { makeConnectFourMove, restartConnectFour } from '../../lib/gameService';
import { PlayerInfo, RoomData } from '../../types/game';

interface ConnectFourGameProps {
  room: RoomData;
  currentUid: string;
  players: PlayerInfo[];
}

export function ConnectFourGame({ room, currentUid, players }: ConnectFourGameProps) {
  const [hoverCol, setHoverCol] = useState<number | null>(null);
  const [busyCol, setBusyCol] = useState<number | null>(null);
  const [rematchBusy, setRematchBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const c4 = room.gameState.c4;
  if (!c4) return null;

  const redPlayer = players.find((p) => p.uid === c4.redUid);
  const yellowPlayer = players.find((p) => p.uid === c4.yellowUid);
  const isFinished = room.gameState.phase === 'finished' || c4.winnerColor !== null;
  const isMyTurn = !isFinished && c4.currentTurnUid === currentUid;
  const myColor =
    currentUid === c4.redUid ? 'Red' : currentUid === c4.yellowUid ? 'Yellow' : null;
  const winningSet = new Set(c4.winningCells || []);

  const handleColumnClick = async (col: number) => {
    if (isFinished || !isMyTurn || busyCol !== null) return;
    if (findAvailableConnectFourRow(c4.board, col) === -1) return;

    setErrorMsg(null);
    setBusyCol(col);
    try {
      await makeConnectFourMove(room.code, col);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to drop disc in that column.');
    } finally {
      setBusyCol(null);
    }
  };

  const handleRematch = async () => {
    if (!isFinished || rematchBusy) return;
    setErrorMsg(null);
    setRematchBusy(true);
    try {
      await restartConnectFour(room.code);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start Connect Four rematch.');
    } finally {
      setRematchBusy(false);
    }
  };

  const turnPlayer = c4.currentTurnUid === c4.redUid ? redPlayer : yellowPlayer;
  const turnColorName = c4.currentTurnUid === c4.redUid ? 'Red' : 'Yellow';

  return (
    <div className="space-y-5">
      {/* Player Scores */}
      <div className="grid grid-cols-2 gap-3">
        {[
          { player: redPlayer, uid: c4.redUid, color: 'Red' as const },
          { player: yellowPlayer, uid: c4.yellowUid, color: 'Yellow' as const },
        ].map(({ player, uid, color }) => {
          const stats = c4.stats?.[uid] ?? { wins: 0, losses: 0, draws: 0 };
          const isTurn = !isFinished && c4.currentTurnUid === uid;
          const isRed = color === 'Red';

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
                <span
                  aria-hidden="true"
                  className={`w-7 h-7 rounded-full border shrink-0 ${
                    isRed
                      ? 'bg-red-500 border-red-600'
                      : 'bg-yellow-400 border-yellow-500'
                  }`}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="font-semibold text-sm text-[#171717] truncate">
                      {player?.name || 'Left'}
                    </span>
                    {uid === currentUid && (
                      <span className="text-xs text-[#6366F1] shrink-0">(You)</span>
                    )}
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

      {/* Turn / Winner Banner */}
      {!isFinished ? (
        <div
          className={`px-4 py-3 rounded-xl border flex items-center justify-between gap-3 ${
            isMyTurn
              ? 'bg-[#EEF2FF] border-[#6366F1]/40'
              : 'bg-[#F8FAFC] border-[#E5E7EB]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span
              className={`w-5 h-5 rounded-full border shrink-0 ${
                turnColorName === 'Red'
                  ? 'bg-red-500 border-red-600'
                  : 'bg-yellow-400 border-yellow-500'
              }`}
            />
            <p className="text-sm font-semibold text-[#171717]">
              {isMyTurn
                ? `Your Turn (${myColor})`
                : `${turnPlayer?.name || 'Opponent'}'s Turn (${turnColorName})`}
            </p>
          </div>
          <span className="font-mono text-xs text-[#737373] tabular-nums shrink-0">
            Round {room.gameState.round}
          </span>
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-[#EEF2FF] border border-[#6366F1]/40 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white border border-[#E5E7EB] text-[#6366F1] flex items-center justify-center shrink-0">
              <Trophy className="w-4.5 h-4.5" />
            </div>
            <div>
              <p className="font-display text-base sm:text-lg font-bold text-[#171717]">
                {c4.winnerColor === 'draw'
                  ? "It's a Draw!"
                  : `${
                      (c4.winnerColor === 'R' ? redPlayer?.name : yellowPlayer?.name) || 'Player'
                    } Wins!`}
              </p>
              <p className="text-xs text-[#737373]">
                {c4.winnerColor === 'draw'
                  ? 'Board full'
                  : `${c4.winnerColor === 'R' ? 'Red' : 'Yellow'} connected four discs`}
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

      {/* Centered 7x6 Connect Four Board */}
      <div className="flex flex-col items-center py-1">
        <div className="w-full max-w-[460px] space-y-2">
          {/* Column Drop Buttons */}
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2 px-2 sm:px-3">
            {Array.from({ length: C4_COLS }).map((_, col) => {
              const colOpen = findAvailableConnectFourRow(c4.board, col) !== -1;
              const canDrop = isMyTurn && colOpen && busyCol === null;

              return (
                <button
                  key={`drop-${col}`}
                  type="button"
                  disabled={!canDrop}
                  onMouseEnter={() => setHoverCol(col)}
                  onMouseLeave={() => setHoverCol(null)}
                  onClick={() => handleColumnClick(col)}
                  aria-label={`Drop disc in column ${col + 1}${!colOpen ? ' (full)' : ''}`}
                  className={`h-8 sm:h-9 rounded-lg flex items-center justify-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] ${
                    canDrop
                      ? 'bg-[#EEF2FF] hover:bg-[#6366F1] text-[#4F46E5] hover:text-white border border-[#6366F1]/30 cursor-pointer'
                      : 'bg-[#F8FAFC] border border-[#E5E7EB] text-[#737373]/40 cursor-not-allowed'
                  }`}
                >
                  {busyCol === col ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ArrowDown className="w-4 h-4" />
                  )}
                </button>
              );
            })}
          </div>

          {/* 6x7 Slots */}
          <div
            role="grid"
            aria-label="Connect Four 7 by 6 board"
            className="grid grid-cols-7 gap-1.5 sm:gap-2 p-2 sm:p-3 rounded-2xl bg-[#4F46E5] border border-[#4338CA] shadow-sm"
          >
            {Array.from({ length: C4_ROWS }).map((_, row) =>
              Array.from({ length: C4_COLS }).map((__, col) => {
                const idx = row * C4_COLS + col;
                const val = c4.board[idx];
                const isWinCell = winningSet.has(idx);
                const isLast = c4.lastMove?.row === row && c4.lastMove?.col === col;
                const colOpen = findAvailableConnectFourRow(c4.board, col) !== -1;
                const canDrop = isMyTurn && colOpen && busyCol === null;
                const isHoveredTarget =
                  canDrop &&
                  hoverCol === col &&
                  findAvailableConnectFourRow(c4.board, col) === row;

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!canDrop}
                    onMouseEnter={() => setHoverCol(col)}
                    onMouseLeave={() => setHoverCol(null)}
                    onClick={() => handleColumnClick(col)}
                    aria-label={`Row ${row + 1} Column ${col + 1}: ${
                      val === 'R' ? 'Red' : val === 'Y' ? 'Yellow' : 'Empty'
                    }`}
                    className={`aspect-square rounded-full flex items-center justify-center transition-colors duration-150 ${
                      val === 'R'
                        ? `bg-red-500 ${isLast ? 'animate-disc-drop' : ''} ${
                            isWinCell ? 'ring-3 ring-white shadow-md scale-[1.03]' : ''
                          }`
                        : val === 'Y'
                          ? `bg-yellow-400 ${isLast ? 'animate-disc-drop' : ''} ${
                              isWinCell ? 'ring-3 ring-white shadow-md scale-[1.03]' : ''
                            }`
                          : isHoveredTarget
                            ? myColor === 'Red'
                              ? 'bg-red-200 cursor-pointer'
                              : 'bg-yellow-200 cursor-pointer'
                            : canDrop
                              ? 'bg-[#F8FAFC] hover:bg-white cursor-pointer'
                              : 'bg-[#F8FAFC]/95 cursor-default'
                    }`}
                  />
                );
              })
            )}
          </div>
        </div>

        <p className="text-xs text-[#737373] mt-3.5 text-center">
          Tap any open column or arrow to drop your disc. Connect 4 horizontally, vertically, or diagonally to win.
        </p>
      </div>
    </div>
  );
}
