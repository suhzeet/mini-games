import { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Crown,
  Gamepad2,
  Link2,
  Loader2,
  LogOut,
  Play,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { GAMES_CATALOG, getGameById } from '../data/games';
import {
  leaveRoom,
  RoomActionError,
  startGame,
  updateRoomGame,
  updateRoomMaxPlayers,
} from '../lib/roomService';
import { GameId, PlayerInfo, RoomData } from '../types/game';

interface WaitingRoomPageProps {
  room: RoomData;
  currentUid: string;
  syncConnected: boolean;
  onLeftRoom: () => void;
}

export function WaitingRoomPage({
  room,
  currentUid,
  syncConnected,
  onLeftRoom,
}: WaitingRoomPageProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [busyAction, setBusyAction] = useState<'start' | 'leave' | 'update' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const isHost = room.hostId === currentUid;
  const players: PlayerInfo[] = Object.values(room.players || {}).sort(
    (a, b) => a.seatIndex - b.seatIndex
  );
  const joinedCount = players.length;
  const onlineCount = players.filter((p) => p.connected).length;
  const selectedGame = getGameById(room.gameType);
  const playerCountCompatible =
    joinedCount >= selectedGame.minPlayers && joinedCount <= selectedGame.maxPlayers;
  const canStart = isHost && playerCountCompatible;
  const openSlots = Math.max(0, room.maxPlayers - joinedCount);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const handleCopyInviteLink = async () => {
    try {
      const inviteUrl = `${window.location.origin}/room/${room.code}`;
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const handleLeave = async () => {
    setActionError(null);
    setBusyAction('leave');
    try {
      await leaveRoom(room.code);
      onLeftRoom();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Could not leave room cleanly. Please try again.'
      );
      setBusyAction(null);
    }
  };

  const handleSelectGame = async (gameId: GameId) => {
    if (!isHost || room.gameType === gameId) return;
    setActionError(null);
    setBusyAction('update');
    try {
      await updateRoomGame(room.code, gameId);
    } catch (err) {
      setActionError(err instanceof RoomActionError ? err.message : 'Failed to update game.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleMaxPlayersChange = async (nextMax: number) => {
    if (!isHost || room.maxPlayers === nextMax) return;
    setActionError(null);
    setBusyAction('update');
    try {
      await updateRoomMaxPlayers(room.code, nextMax);
    } catch (err) {
      setActionError(err instanceof RoomActionError ? err.message : 'Failed to update player cap.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleStart = async () => {
    if (!canStart) return;
    setActionError(null);
    setBusyAction('start');
    try {
      await startGame(room.code);
    } catch (err) {
      setActionError(err instanceof RoomActionError ? err.message : 'Unable to start the game.');
      setBusyAction(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      {/* Room Header Card */}
      <section className="rounded-2xl bg-[#111829] border border-slate-800 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
            <span className="text-cyan-300">Waiting Room</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              {syncConnected ? (
                <>
                  <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Live Sync Connected</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-amber-400" />
                  <span>Reconnecting...</span>
                </>
              )}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div>
              <p className="text-xs text-slate-400 mb-1">Room Code</p>
              <p
                aria-label={`Room code ${room.code}`}
                className="font-mono text-3xl sm:text-4xl font-bold tracking-[0.22em] text-white tabular-nums"
              >
                {room.code}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2 sm:pt-4">
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/30 text-indigo-200 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                {copiedCode ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    Copied Code
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Copy Code
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleCopyInviteLink}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0B1020] hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    Link Copied
                  </>
                ) : (
                  <>
                    <Link2 className="w-4 h-4 text-cyan-400" />
                    Copy Invite Link
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between lg:justify-end gap-4 pt-4 lg:pt-0 border-t lg:border-t-0 border-slate-800">
          <div className="text-left lg:text-right">
            <p className="text-xs text-slate-400">Joined Players</p>
            <p className="font-mono text-xl font-bold text-white tabular-nums">
              {joinedCount} / {room.maxPlayers}
            </p>
          </div>

          <button
            type="button"
            onClick={handleLeave}
            disabled={busyAction === 'leave'}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-200 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            {busyAction === 'leave' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <LogOut className="w-4 h-4" />
            )}
            Leave Room
          </button>
        </div>
      </section>

      {actionError && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm flex items-start gap-2.5"
        >
          <AlertCircle className="w-4.5 h-4.5 text-rose-400 shrink-0 mt-0.5" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Main 2-Column Lobby Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Connected Players Roster */}
        <section className="lg:col-span-7 rounded-2xl bg-[#111829] border border-slate-800 p-6">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                Connected Players
              </h2>
              <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                {onlineCount} online · {joinedCount} of {room.maxPlayers} seats filled
              </p>
            </div>
            <Users className="w-5 h-5 text-cyan-400 shrink-0" />
          </div>

          <div className="space-y-3">
            {players.map((player) => {
              const isMe = player.uid === currentUid;
              const isRoomHost = player.uid === room.hostId;
              const initial = player.name.charAt(0).toUpperCase();

              return (
                <div
                  key={player.uid}
                  className={`p-4 rounded-xl border flex items-center justify-between gap-4 transition-colors ${
                    isMe
                      ? 'bg-indigo-500/10 border-indigo-400/40'
                      : 'bg-[#0B1020] border-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 text-white font-display font-bold text-base flex items-center justify-center shrink-0">
                      {initial}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-white truncate max-w-[180px] sm:max-w-[260px]">
                          {player.name}
                        </span>
                        {isMe && (
                          <span className="text-xs font-medium text-cyan-300">(You)</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5 tabular-nums">
                        <span>Seat 0{player.seatIndex + 1}</span>
                        {isRoomHost && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                              <Crown className="w-3.5 h-3.5" />
                              Host
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Explicit Text + Icon Connection Status */}
                  <div className="shrink-0 flex items-center gap-1.5 text-xs font-medium">
                    {player.connected ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-300">
                        <Wifi className="w-3.5 h-3.5" />
                        Online
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-slate-400">
                        <WifiOff className="w-3.5 h-3.5 text-amber-400" />
                        Offline
                      </span>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Empty Seat Slots */}
            {Array.from({ length: room.maxPlayers }, (_, seatIdx) => seatIdx)
              .filter((seatIdx) => !players.some((p) => p.seatIndex === seatIdx))
              .slice(0, openSlots)
              .map((seatIdx) => (
                <div
                  key={`open-seat-${seatIdx}`}
                  className="p-4 rounded-xl border border-dashed border-slate-800 bg-[#0B1020]/50 flex items-center justify-between gap-4 text-slate-500"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-xl border border-slate-800 bg-[#0E1526] flex items-center justify-center font-mono text-xs tabular-nums">
                      0{seatIdx + 1}
                    </div>
                    <span className="text-sm">Waiting for friend to join...</span>
                  </div>
                  <span className="text-xs font-mono">OPEN</span>
                </div>
              ))}
          </div>
        </section>

        {/* Right: Game Selection & Host Match Launch */}
        <section className="lg:col-span-5 rounded-2xl bg-[#111829] border border-slate-800 p-6 space-y-6">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="font-display text-xl font-bold text-white">Selected Game</h2>
              <Gamepad2 className="w-5 h-5 text-indigo-400" />
            </div>

            <div className="rounded-xl overflow-hidden border border-slate-800 bg-[#0B1020]">
              <div className="aspect-[16/9] relative bg-[#080D1A]">
                <img
                  src={selectedGame.image}
                  alt={selectedGame.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B1020] via-transparent to-transparent" />
              </div>
              <div className="p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-lg font-bold text-white">
                    {selectedGame.title}
                  </h3>
                  <span className="text-xs font-semibold text-emerald-300">Playable Now</span>
                </div>
                <p className="text-xs text-slate-400 mt-1 tabular-nums">
                  {selectedGame.playerLabel} · {selectedGame.category}
                </p>
                <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                  {selectedGame.description}
                </p>
              </div>
            </div>
          </div>

          {/* Host Controls */}
          {isHost ? (
            <div className="space-y-5 pt-2 border-t border-slate-800/80">
              <div>
                <p className="text-xs font-medium text-slate-300 mb-2">
                  Switch Game Mode
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {GAMES_CATALOG.map((g) => {
                    const active = g.id === room.gameType;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => handleSelectGame(g.id)}
                        className={`px-3 py-2 rounded-lg text-left text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-indigo-500/20 border-cyan-400 text-white'
                            : 'bg-[#0B1020] border-slate-800 text-slate-400 hover:text-white hover:border-slate-600'
                        }`}
                      >
                        <div className="truncate">{g.title}</div>
                        <div className="text-[11px] font-normal text-slate-400 mt-0.5 tabular-nums">
                          {g.playerLabel}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-300 mb-2">
                  Room Capacity
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {[2, 3, 4].map((cap) => {
                    const active = room.maxPlayers === cap;
                    const disabled = cap < joinedCount || busyAction !== null;
                    return (
                      <button
                        key={cap}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleMaxPlayersChange(cap)}
                        className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors tabular-nums cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                          active
                            ? 'bg-indigo-500 border-indigo-400 text-white'
                            : 'bg-[#0B1020] border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        {cap} Max
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleStart}
                  disabled={!canStart || busyAction === 'start'}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 hover:from-indigo-400 hover:to-cyan-400 disabled:opacity-45 disabled:cursor-not-allowed text-white font-semibold text-sm sm:text-base transition-all cursor-pointer whitespace-nowrap"
                >
                  {busyAction === 'start' ? (
                    <>
                      <Loader2 className="w-4.5 h-4.5 animate-spin" />
                      Starting Session...
                    </>
                  ) : (
                    <>
                      <Play className="w-4.5 h-4.5" />
                      Start Game
                    </>
                  )}
                </button>

                {joinedCount < 2 && (
                  <p className="text-xs text-center text-slate-400">
                    Waiting for a second player to join before starting.
                  </p>
                )}
                {joinedCount > selectedGame.maxPlayers && (
                  <p className="text-xs text-center text-amber-300">
                    {selectedGame.title} supports {selectedGame.maxPlayers} players (currently{' '}
                    {joinedCount} in room). Switch to Quiz Battle for 2–4 players.
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-[#0B1020] border border-slate-800 text-center space-y-1">
              <p className="text-sm font-semibold text-white">
                Waiting for Host to Start
              </p>
              <p className="text-xs text-slate-400">
                Your lobby updates automatically when the host switches games or starts the match.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
