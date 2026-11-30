import {
  get,
  onDisconnect,
  onValue,
  ref,
  remove,
  runTransaction,
  serverTimestamp,
  set,
  update,
} from 'firebase/database';
import { ensureAnonymousAuth, rtdb } from './firebase';
import { GameId, PlayerInfo, RoomData } from '../types/game';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ACTIVE_ROOM_STORAGE_KEY = 'fgh_active_room';
const PLAYER_NAME_STORAGE_KEY = 'fgh_player_name';

export class RoomActionError extends Error {
  constructor(
    message: string,
    public readonly causeError?: unknown
  ) {
    super(message);
    this.name = 'RoomActionError';
  }
}

export function generateRoomCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function sanitizeDisplayName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, 20);
}

export function validateDisplayName(raw: string): string | null {
  const clean = sanitizeDisplayName(raw);
  if (clean.length < 2) {
    return 'Display name must be at least 2 characters.';
  }
  if (clean.length > 20) {
    return 'Display name cannot exceed 20 characters.';
  }
  return null;
}

export function saveActiveRoomCode(code: string | null): void {
  try {
    if (code) {
      sessionStorage.setItem(ACTIVE_ROOM_STORAGE_KEY, code);
      const url = new URL(window.location.href);
      url.searchParams.set('room', code);
      window.history.replaceState({}, '', url.toString());
    } else {
      sessionStorage.removeItem(ACTIVE_ROOM_STORAGE_KEY);
      const url = new URL(window.location.href);
      if (url.searchParams.has('room')) {
        url.searchParams.delete('room');
        window.history.replaceState({}, '', url.toString());
      }
    }
  } catch {
    // Ignore storage/history restrictions
  }
}

export function getSavedRoomCode(): string | null {
  try {
    const urlCode = new URL(window.location.href).searchParams.get('room');
    if (urlCode) {
      const normalized = normalizeRoomCode(urlCode);
      if (normalized.length === 6) return normalized;
    }
    const stored = sessionStorage.getItem(ACTIVE_ROOM_STORAGE_KEY);
    return stored && stored.length === 6 ? stored : null;
  } catch {
    return null;
  }
}

export function savePlayerName(name: string): void {
  try {
    localStorage.setItem(PLAYER_NAME_STORAGE_KEY, sanitizeDisplayName(name));
  } catch {
    // Ignore storage restrictions
  }
}

export function getSavedPlayerName(): string {
  try {
    return localStorage.getItem(PLAYER_NAME_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function getSortedPlayers(room: RoomData): PlayerInfo[] {
  if (!room.players) return [];
  return Object.values(room.players).sort((a, b) => a.joinedAt - b.joinedAt);
}

export async function createRoom(params: {
  displayName: string;
  maxPlayers: number;
  gameType: GameId;
}): Promise<RoomData> {
  const cleanName = sanitizeDisplayName(params.displayName);
  const nameErr = validateDisplayName(cleanName);
  if (nameErr) throw new RoomActionError(nameErr);

  const clampedMax = Math.min(4, Math.max(2, Math.round(params.maxPlayers)));
  const user = await ensureAnonymousAuth();
  savePlayerName(cleanName);

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateRoomCode();
    const roomRef = ref(rtdb, `rooms/${code}`);

    const result = await runTransaction(roomRef, (existing) => {
      if (existing !== null) {
        return; // Abort transaction if collision
      }
      const now = serverTimestamp();
      return {
        code,
        hostId: user.uid,
        gameType: params.gameType,
        maxPlayers: clampedMax,
        status: 'waiting',
        createdAt: now,
        updatedAt: now,
        seats: {
          '0': user.uid,
        },
        players: {
          [user.uid]: {
            uid: user.uid,
            name: cleanName,
            seatIndex: 0,
            isHost: true,
            connected: true,
            joinedAt: now,
            lastSeen: now,
            score: 0,
          },
        },
        gameState: {
          phase: 'waiting',
          round: 0,
          startedAt: 0,
        },
      };
    });

    if (result.committed && result.snapshot.exists()) {
      const created = result.snapshot.val() as RoomData;
      saveActiveRoomCode(code);
      return created;
    }
  }

  throw new RoomActionError('Could not allocate a unique room code. Please try again.');
}

export async function joinRoom(params: {
  displayName: string;
  roomCode: string;
}): Promise<RoomData> {
  const cleanName = sanitizeDisplayName(params.displayName);
  const nameErr = validateDisplayName(cleanName);
  if (nameErr) throw new RoomActionError(nameErr);

  const code = normalizeRoomCode(params.roomCode);
  if (code.length !== 6) {
    throw new RoomActionError('Enter a valid 6-character room code.');
  }

  const user = await ensureAnonymousAuth();
  savePlayerName(cleanName);

  const roomRef = ref(rtdb, `rooms/${code}`);
  const snapshot = await get(roomRef);

  if (!snapshot.exists()) {
    throw new RoomActionError(`Room "${code}" does not exist. Check the code and try again.`);
  }

  const room = snapshot.val() as RoomData;
  const existingPlayers = room.players || {};
  const existingPlayer = existingPlayers[user.uid];

  // Reconnection if this authenticated player is already a member
  if (existingPlayer) {
    const playerRef = ref(rtdb, `rooms/${code}/players/${user.uid}`);
    await update(playerRef, {
      name: cleanName,
      connected: true,
      lastSeen: serverTimestamp(),
    });
    saveActiveRoomCode(code);
    const updatedSnap = await get(roomRef);
    return updatedSnap.val() as RoomData;
  }

  if (room.status !== 'waiting') {
    throw new RoomActionError('This room is already in a match and cannot accept new players.');
  }

  // Prevent duplicate display names among distinct players
  const lowerRequested = cleanName.toLowerCase();
  const duplicateName = Object.values(existingPlayers).some(
    (p) => p.uid !== user.uid && p.name.trim().toLowerCase() === lowerRequested
  );
  if (duplicateName) {
    throw new RoomActionError(
      `The name "${cleanName}" is already taken in room ${code}. Choose another display name.`
    );
  }

  // Claim an open seat atomically using a seat transaction (enforced by database.rules.json)
  let claimedSeat: number | null = null;
  const currentSeats = room.seats || {};

  for (let seat = 0; seat < room.maxPlayers; seat++) {
    if (currentSeats[String(seat)]) continue;
    const seatRef = ref(rtdb, `rooms/${code}/seats/${seat}`);
    const tx = await runTransaction(seatRef, (val) => {
      if (val === null) {
        return user.uid;
      }
      return; // Already taken
    });
    if (tx.committed && tx.snapshot.val() === user.uid) {
      claimedSeat = seat;
      break;
    }
  }

  if (claimedSeat === null) {
    throw new RoomActionError(`Room "${code}" is full (${room.maxPlayers}/${room.maxPlayers} players).`);
  }

  const now = serverTimestamp();
  try {
    await set(ref(rtdb, `rooms/${code}/players/${user.uid}`), {
      uid: user.uid,
      name: cleanName,
      seatIndex: claimedSeat,
      isHost: room.hostId === user.uid,
      connected: true,
      joinedAt: now,
      lastSeen: now,
      score: 0,
    });
    await set(ref(rtdb, `rooms/${code}/updatedAt`), now);
  } catch (err) {
    // Release claimed seat if writing the player record failed
    await remove(ref(rtdb, `rooms/${code}/seats/${claimedSeat}`)).catch(() => undefined);
    throw err;
  }

  saveActiveRoomCode(code);
  const updatedSnap = await get(roomRef);
  return updatedSnap.val() as RoomData;
}

export function subscribeToRoom(params: {
  roomCode: string;
  uid: string;
  onUpdate: (room: RoomData | null) => void;
  onError: (err: unknown) => void;
}): () => void {
  const { roomCode, uid, onUpdate, onError } = params;
  const roomRef = ref(rtdb, `rooms/${roomCode}`);
  const playerRef = ref(rtdb, `rooms/${roomCode}/players/${uid}`);
  const connectedRef = ref(rtdb, '.info/connected');

  let activeDisconnectHandler: ReturnType<typeof onDisconnect> | null = null;
  let isMember = false;

  const unsubscribeRoom = onValue(
    roomRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        isMember = false;
        onUpdate(null);
        return;
      }
      const data = snapshot.val() as RoomData;
      isMember = Boolean(data.players && data.players[uid]);
      onUpdate(data);
    },
    (error) => {
      onError(error);
    }
  );

  const unsubscribeConnected = onValue(connectedRef, (snap) => {
    if (snap.val() === true && isMember) {
      activeDisconnectHandler = onDisconnect(playerRef);
      void activeDisconnectHandler
        .update({
          connected: false,
          lastSeen: serverTimestamp(),
        })
        .then(() => {
          return update(playerRef, {
            connected: true,
            lastSeen: serverTimestamp(),
          });
        })
        .catch(() => undefined);
    }
  });

  // Also ensure presence is marked online immediately if already connected
  void get(playerRef)
    .then((snap) => {
      if (snap.exists()) {
        isMember = true;
        activeDisconnectHandler = onDisconnect(playerRef);
        void activeDisconnectHandler.update({
          connected: false,
          lastSeen: serverTimestamp(),
        });
        void update(playerRef, {
          connected: true,
          lastSeen: serverTimestamp(),
        });
      }
    })
    .catch(() => undefined);

  return () => {
    unsubscribeRoom();
    unsubscribeConnected();
    if (activeDisconnectHandler) {
      void activeDisconnectHandler.cancel().catch(() => undefined);
    }
  };
}

export async function leaveRoom(roomCode: string): Promise<void> {
  const code = normalizeRoomCode(roomCode);
  const user = await ensureAnonymousAuth();
  const roomRef = ref(rtdb, `rooms/${code}`);

  try {
    await onDisconnect(ref(rtdb, `rooms/${code}/players/${user.uid}`)).cancel();
  } catch {
    // Ignore
  }

  const snap = await get(roomRef);
  if (!snap.exists()) {
    saveActiveRoomCode(null);
    return;
  }

  const room = snap.val() as RoomData;
  const players = getSortedPlayers(room);
  const me = room.players?.[user.uid];

  if (!me) {
    saveActiveRoomCode(null);
    return;
  }

  const remaining = players.filter((p) => p.uid !== user.uid);

  if (remaining.length === 0) {
    // Remove own player + seat first, then delete empty room
    await update(roomRef, {
      [`players/${user.uid}`]: null,
      [`seats/${me.seatIndex}`]: null,
    });
    await remove(roomRef);
    saveActiveRoomCode(null);
    return;
  }

  const updates: Record<string, unknown> = {
    [`players/${user.uid}`]: null,
    [`seats/${me.seatIndex}`]: null,
    updatedAt: serverTimestamp(),
  };

  // If leaving player is the host, atomically promote the next connected (or earliest) player
  if (room.hostId === user.uid) {
    const nextHost = remaining.find((p) => p.connected) || remaining[0];
    updates.hostId = nextHost.uid;
    updates[`players/${nextHost.uid}/isHost`] = true;
  }

  await update(roomRef, updates);

  saveActiveRoomCode(null);
}

export async function updateRoomGame(roomCode: string, gameType: GameId): Promise<void> {
  const user = await ensureAnonymousAuth();
  const roomRef = ref(rtdb, `rooms/${roomCode}`);
  const snap = await get(roomRef);
  if (!snap.exists()) {
    throw new RoomActionError('Room no longer exists.');
  }
  const room = snap.val() as RoomData;
  if (room.hostId !== user.uid) {
    throw new RoomActionError('Only the room host can change the selected game.');
  }
  if (room.status !== 'waiting') {
    throw new RoomActionError('Cannot change the game after the match has started.');
  }
  await update(roomRef, {
    gameType,
    updatedAt: serverTimestamp(),
  });
}

export async function updateRoomMaxPlayers(roomCode: string, maxPlayers: number): Promise<void> {
  const user = await ensureAnonymousAuth();
  const roomRef = ref(rtdb, `rooms/${roomCode}`);
  const snap = await get(roomRef);
  if (!snap.exists()) {
    throw new RoomActionError('Room no longer exists.');
  }
  const room = snap.val() as RoomData;
  if (room.hostId !== user.uid) {
    throw new RoomActionError('Only the room host can update the player limit.');
  }
  const currentCount = Object.keys(room.players || {}).length;
  if (maxPlayers < currentCount) {
    throw new RoomActionError(
      `Cannot set max players below the ${currentCount} players currently in the room.`
    );
  }
  await update(roomRef, {
    maxPlayers: Math.min(4, Math.max(2, maxPlayers)),
    updatedAt: serverTimestamp(),
  });
}

export async function startGame(roomCode: string): Promise<void> {
  const user = await ensureAnonymousAuth();
  const roomRef = ref(rtdb, `rooms/${roomCode}`);
  const snap = await get(roomRef);
  if (!snap.exists()) {
    throw new RoomActionError('Room no longer exists.');
  }

  const room = snap.val() as RoomData;
  if (room.hostId !== user.uid) {
    throw new RoomActionError('Only the room host can start the game.');
  }

  const players = getSortedPlayers(room);
  if (players.length < 2) {
    throw new RoomActionError('At least 2 players must join before starting the game.');
  }

  await update(roomRef, {
    status: 'playing',
    updatedAt: serverTimestamp(),
    gameState: {
      phase: 'staging',
      round: 1,
      startedAt: Date.now(),
    },
  });
}

export async function returnToLobby(roomCode: string): Promise<void> {
  const user = await ensureAnonymousAuth();
  const roomRef = ref(rtdb, `rooms/${roomCode}`);
  const snap = await get(roomRef);
  if (!snap.exists()) return;

  const room = snap.val() as RoomData;
  if (room.hostId !== user.uid) {
    throw new RoomActionError('Only the room host can return everyone to the waiting room.');
  }

  await update(roomRef, {
    status: 'waiting',
    updatedAt: serverTimestamp(),
    gameState: {
      phase: 'waiting',
      round: 0,
      startedAt: 0,
    },
  });
}
