import { useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  Loader2,
  RotateCcw,
  Trophy,
  Wifi,
  WifiOff,
} from 'lucide-react';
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
    <div className="space-y-6">
      {/* Player Disc Indicators & Session Scoreboard */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
              className={`p-4 rounded-xl border transition-colors ${
                isTurn
                  ? isRed
                    ? 'bg-rose-500/10 border-rose-400/50'
                    : 'bg-amber-400/10 border-amber-300/50'
                  : 'bg-[#0B1020] border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    aria-hidden="true"
                    className={`w-8 h-8 rounded-full border-2 shrink-0 shadow-inner ${
                      isRed
                        ? 'bg-rose-500 border-rose-300'
                        : 'bg-amber-400 border-amber-200'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-white truncate">
                        {player?.name || 'Player left'}
                      </span>
                      {uid === currentUid && (
                        <span className="text-xs text-cyan-300">(You)</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
                      {color} Discs · {stats.wins}W · {stats.losses}L · {stats.draws}D
                    </p>
                  </div>
                </div>

                <span className="text-xs font-medium shrink-0">
                  {player ? (
                    player.connected ? (
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <Wifi className="w-3.5 h-3.5" />
                        Online
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <WifiOff className="w-3.5 h-3.5" />
                        Offline
                      </span>
                    )
                  ) : (
                    <span className="text-rose-300">Left</span>
                  )}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Turn / Winner Banner */}
      {!isFinished ? (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between gap-4 ${
            isMyTurn
              ? 'bg-cyan-500/10 border-cyan-400/40'
              : 'bg-[#0B1020] border-slate-800'
          }`}
        >
          <div className="flex items-center gap-3">
            <span
              className={`w-6 h-6 rounded-full border-2 shrink-0 ${
                turnColorName === 'Red'
                  ? 'bg-rose-500 border-rose-300'
                  : 'bg-amber-400 border-amber-200'
              }`}
            />
            <div>
              <p className="text-sm font-semibold text-white">
                {isMyTurn
                  ? `Your Turn (${myColor} Disc)`
                  : `${turnPlayer?.name || 'Opponent'}'s Turn (${turnColorName} Disc)`}
              </p>
              <p className="text-xs text-slate-400">
                {isMyTurn
                  ? 'Select a column below to drop your disc to the lowest open slot.'
                  : 'Waiting for opponent to choose a column.'}
              </p>
            </div>
          </div>
          <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
            Round {room.gameState.round}
          </span>
        </div>
      ) : (
        <div className="p-4 sm:p-5 rounded-xl bg-indigo-500/15 border border-indigo-400/40 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-300 flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <p className="font-display text-lg font-bold text-white">
                {c4.winnerColor === 'draw'
                  ? "It's a Draw!"
                  : `${
                      (c4.winnerColor === 'R' ? redPlayer?.name : yellowPlayer?.name) || 'Player'
                    } Wins!`}
              </p>
              <p className="text-xs text-slate-300">
                {c4.winnerColor === 'draw'
                  ? 'All 42 slots are filled with no four-in-a-row.'
                  : `Connected four ${c4.winnerColor === 'R' ? 'Red' : 'Yellow'} discs!`}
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

      {/* 7x6 Interactive Board */}
      <div className="flex flex-col items-center">
        <div className="w-full max-w-[490px] p-2 sm:p-4 rounded-2xl bg-[#0F1B38] border border-indigo-500/30 shadow-2xl">
          {/* Column Drop Buttons */}
          <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-2 sm:mb-2.5">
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
                  className={`h-8 sm:h-9 rounded-lg flex items-center justify-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                    canDrop
                      ? 'bg-[#17254B] hover:bg-indigo-500/40 border border-indigo-400/30 text-cyan-200 cursor-pointer'
                      : 'bg-[#0B1226] border border-slate-800/60 text-slate-600 cursor-not-allowed'
                  }`}
                >
                  {busyCol === col ? (
                    <Loader2 className="w-4 h-4 animate-spin text-cyan-300" />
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
            className="grid grid-cols-7 gap-1 sm:gap-2 p-1.5 sm:p-3 rounded-xl bg-[#091124] border border-slate-800"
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
                    className={`aspect-square rounded-full border-2 flex items-center justify-center transition-all duration-150 ${
                      val === 'R'
                        ? isWinCell
                          ? 'bg-rose-500 border-white shadow-lg shadow-rose-500/50 scale-105'
                          : isLast
                            ? 'bg-rose-500 border-rose-200 ring-2 ring-white/40'
                            : 'bg-rose-500 border-rose-400/80'
                        : val === 'Y'
                          ? isWinCell
                            ? 'bg-amber-400 border-white shadow-lg shadow-amber-400/50 scale-105'
                            : isLast
                              ? 'bg-amber-400 border-amber-100 ring-2 ring-white/40'
                              : 'bg-amber-400 border-amber-300/80'
                          : isHoveredTarget
                            ? myColor === 'Red'
                              ? 'bg-rose-500/25 border-rose-400/60 cursor-pointer'
                              : 'bg-amber-400/25 border-amber-300/60 cursor-pointer'
                            : canDrop
                              ? 'bg-[#0D162D] border-slate-800 hover:border-slate-600 cursor-pointer'
                              : 'bg-[#0B1224] border-slate-800/70 cursor-default'
                    }`}
                  />
                );
              })
            )}
          </div>
        </div>

        <p className="text-xs text-slate-400 mt-4 text-center">
          Click any open column or top arrow to drop a disc. Connect 4 horizontally, vertically, or diagonally to win.
        </p>
      </div>
    </div>
  );
}
