import { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Crown,
  Link2,
  Loader2,
  LogOut,
  Play,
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
import { GameArtwork } from './GameArtwork';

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
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      {/* Room Code Header */}
      <section className="rounded-2xl bg-white border border-[#E5E7EB] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5 shadow-xs">
        <div className="space-y-3">
          <div className="flex items-center gap-2.5 text-xs font-medium text-[#737373]">
            <span>Waiting Room</span>
            <span aria-hidden="true">·</span>
            {syncConnected ? (
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <Wifi className="w-3.5 h-3.5" />
                Connected
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-amber-700">
                <WifiOff className="w-3.5 h-3.5" />
                Reconnecting...
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <div>
              <p className="text-xs text-[#737373] mb-0.5">Room Code</p>
              <p
                aria-label={`Room code ${room.code}`}
                className="font-mono text-3xl sm:text-4xl font-bold tracking-[0.2em] text-[#171717] tabular-nums"
              >
                {room.code}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EEF2FF] hover:bg-[#E0E7FF] text-[#4F46E5] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                {copiedCode ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    Copied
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
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E5E7EB] text-[#171717] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    Link Copied
                  </>
                ) : (
                  <>
                    <Link2 className="w-4 h-4 text-[#737373]" />
                    Copy Invite Link
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between md:justify-end gap-4 pt-4 md:pt-0 border-t md:border-t-0 border-[#E5E7EB]">
          <div className="text-left md:text-right">
            <p className="text-xs text-[#737373]">Players</p>
            <p className="font-mono text-lg font-bold text-[#171717] tabular-nums">
              {joinedCount} / {room.maxPlayers}
            </p>
          </div>

          <button
            type="button"
            onClick={handleLeave}
            disabled={busyAction === 'leave'}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-rose-50 border border-[#E5E7EB] hover:border-rose-200 text-[#171717] hover:text-rose-700 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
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
          className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Lobby Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Players List */}
        <section className="lg:col-span-7 rounded-2xl bg-white border border-[#E5E7EB] p-5 sm:p-6 shadow-xs">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="font-display text-lg font-bold text-[#171717]">Players</h2>
            <span className="text-xs text-[#737373] tabular-nums">
              {joinedCount} of {room.maxPlayers} joined
            </span>
          </div>

          <div className="space-y-2.5">
            {players.map((player) => {
              const isMe = player.uid === currentUid;
              const isRoomHost = player.uid === room.hostId;
              const initial = player.name.charAt(0).toUpperCase();

              return (
                <div
                  key={player.uid}
                  className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                    isMe
                      ? 'bg-[#EEF2FF]/60 border-[#6366F1]/40'
                      : 'bg-[#F8FAFC] border-[#E5E7EB]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[#6366F1] text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
                      {initial}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-sm text-[#171717] truncate max-w-[160px] sm:max-w-[240px]">
                          {player.name}
                        </span>
                        {isMe && (
                          <span className="text-xs font-medium text-[#6366F1]">(You)</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-[#737373] mt-0.5">
                        {isRoomHost ? (
                          <span className="inline-flex items-center gap-1 text-[#4F46E5] font-medium">
                            <Crown className="w-3.5 h-3.5" />
                            Host
                          </span>
                        ) : (
                          <span>Player</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-xs font-medium">
                    {player.connected ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <Wifi className="w-3.5 h-3.5" />
                        Online
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[#737373]">
                        <WifiOff className="w-3.5 h-3.5 text-amber-600" />
                        Offline
                      </span>
                    )}
                  </div>
                </div>
              );
            })}

            {Array.from({ length: room.maxPlayers }, (_, seatIdx) => seatIdx)
              .filter((seatIdx) => !players.some((p) => p.seatIndex === seatIdx))
              .slice(0, openSlots)
              .map((seatIdx) => (
                <div
                  key={`open-seat-${seatIdx}`}
                  className="p-3.5 rounded-xl border border-dashed border-[#E5E7EB] bg-[#F8FAFC]/60 flex items-center justify-between gap-3 text-[#737373]"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full border border-[#E5E7EB] bg-white flex items-center justify-center font-mono text-xs tabular-nums">
                      {seatIdx + 1}
                    </div>
                    <span className="text-sm">Waiting for friend...</span>
                  </div>
                </div>
              ))}
          </div>
        </section>

        {/* Game Selection & Start */}
        <section className="lg:col-span-5 rounded-2xl bg-white border border-[#E5E7EB] p-5 sm:p-6 space-y-5 shadow-xs">
          <div className="space-y-3 pb-4 border-b border-[#E5E7EB]">
            <div className="flex items-center gap-3.5">
              <GameArtwork gameId={selectedGame.id} className="w-12 h-12 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs text-[#737373] tabular-nums">
                  {selectedGame.playerLabel} · {selectedGame.category}
                </p>
                <h2 className="font-display text-lg font-bold text-[#171717] truncate">
                  {selectedGame.title}
                </h2>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-[#737373] leading-relaxed">
              {selectedGame.description}
            </p>
          </div>

          {isHost ? (
            <div className="space-y-5">
              <div>
                <p className="text-xs font-medium text-[#737373] mb-2">Switch Game</p>
                <div className="grid grid-cols-2 gap-2">
                  {GAMES_CATALOG.map((g) => {
                    const active = g.id === room.gameType;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => handleSelectGame(g.id)}
                        className={`px-3 py-2.5 rounded-xl text-left border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#EEF2FF] border-[#6366F1] text-[#4F46E5]'
                            : 'bg-white border-[#E5E7EB] text-[#171717] hover:border-[#6366F1]/40'
                        }`}
                      >
                        <div className="text-xs font-semibold truncate">{g.title}</div>
                        <div className="text-[11px] font-normal text-[#737373] mt-0.5 tabular-nums">
                          {g.playerLabel}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-[#737373] mb-2">Max Players</p>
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
                        className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-colors tabular-nums cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                          active
                            ? 'bg-[#6366F1] border-[#6366F1] text-white'
                            : 'bg-white border-[#E5E7EB] text-[#171717] hover:border-[#6366F1]/40'
                        }`}
                      >
                        {cap} Max
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={handleStart}
                  disabled={!canStart || busyAction === 'start'}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] disabled:opacity-45 disabled:cursor-not-allowed text-white font-semibold text-sm sm:text-base transition-colors cursor-pointer whitespace-nowrap"
                >
                  {busyAction === 'start' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Starting Game...
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" />
                      Start Game
                    </>
                  )}
                </button>

                {joinedCount < 2 && (
                  <p className="text-xs text-center text-[#737373]">
                    Waiting for a second player to join.
                  </p>
                )}
                {joinedCount > selectedGame.maxPlayers && (
                  <p className="text-xs text-center text-amber-700">
                    {selectedGame.title} supports {selectedGame.maxPlayers} players. Switch to Quiz Battle for {joinedCount} players.
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] text-center space-y-1">
              <p className="text-sm font-semibold text-[#171717]">
                Waiting for host to start
              </p>
              <p className="text-xs text-[#737373]">
                The game will open automatically once the host starts.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
