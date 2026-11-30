import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  db,
  ensureAnonymousAuth,
  handleFirestoreError,
  OperationType,
  timestampToMillis,
} from './firebase';
import {
  ConnectFourState,
  GameId,
  PlayerInfo,
  QuizAnswerSubmission,
  QuizBattleState,
  RoomData,
  RoomGameState,
  RoomStatus,
  RpsCommit,
  RpsReveal,
  RpsState,
} from '../types/game';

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

export interface FirestoreRoomDoc {
  code: string;
  hostId: string;
  gameType: GameId;
  maxPlayers: number;
  status: 'waiting' | 'playing';
  seats: Record<string, string>;
  memberUids: Record<string, boolean>;
  memberNames: Record<string, string>;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface FirestoreRoomMemberDoc {
  uid: string;
  name: string;
  seatIndex: number;
  isHost: boolean;
  connected: boolean;
  joinedAt: unknown;
  lastSeen: unknown;
  score: number;
}

export interface FirestoreGameSessionDoc {
  phase: string;
  gameType: GameId;
  round: number;
  startedAt: number;
  updatedAt: unknown;
  ttt?: RoomGameState['ttt'];
  rps?: Omit<RpsState, 'commits' | 'reveals'>;
  quiz?: Omit<QuizBattleState, 'answers'>;
  c4?: ConnectFourState;
}

export interface FirestoreSubmissionDoc {
  type: 'rps_commit' | 'rps_reveal' | 'quiz_answer';
  uid: string;
  allowedUids: string[];
  round: number;
  matchStartedAt?: number;
  qIdx?: number;
  hash?: string;
  choice?: 'rock' | 'paper' | 'scissors';
  salt?: string;
  selectedIndex?: number;
  answeredAt?: number;
  submittedAt: unknown;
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

export function getRoomCodeFromLocation(): string | null {
  try {
    const url = new URL(window.location.href);
    const queryCode = url.searchParams.get('room');
    if (queryCode) {
      const normalized = normalizeRoomCode(queryCode);
      if (normalized.length === 6) return normalized;
    }

    const pathMatch = url.pathname.match(/^\/(?:room|join)\/([a-zA-Z0-9]{6})\/?$/);
    if (pathMatch) {
      const normalized = normalizeRoomCode(pathMatch[1]);
      if (normalized.length === 6) return normalized;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveActiveRoomCode(code: string | null): void {
  try {
    if (code) {
      sessionStorage.setItem(ACTIVE_ROOM_STORAGE_KEY, code);
      window.history.replaceState({}, '', `/room/${code}`);
    } else {
      sessionStorage.removeItem(ACTIVE_ROOM_STORAGE_KEY);
      if (
        window.location.pathname.startsWith('/room/') ||
        new URL(window.location.href).searchParams.has('room')
      ) {
        window.history.replaceState({}, '', '/');
      }
    }
  } catch {
    // Ignore storage/history restrictions
  }
}

export function getSavedRoomCode(): string | null {
  try {
    const locationCode = getRoomCodeFromLocation();
    if (locationCode) return locationCode;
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
  return Object.values(room.players).sort((a, b) => a.seatIndex - b.seatIndex);
}

export function stripGameStateForSessionDoc(
  gameState: RoomGameState,
  gameType: GameId
): FirestoreGameSessionDoc {
  const base: FirestoreGameSessionDoc = {
    phase: gameState.phase,
    gameType,
    round: gameState.round,
    startedAt: gameState.startedAt,
    updatedAt: serverTimestamp(),
  };

  if (gameType === 'tic-tac-toe' && gameState.ttt) {
    base.ttt = gameState.ttt;
  } else if (gameType === 'rock-paper-scissors' && gameState.rps) {
    base.rps = {
      p1Uid: gameState.rps.p1Uid,
      p2Uid: gameState.rps.p2Uid,
      deadlineAt: gameState.rps.deadlineAt,
      outcome: gameState.rps.outcome ?? null,
      stats: gameState.rps.stats,
    };
  } else if (gameType === 'quiz-battle' && gameState.quiz) {
    base.quiz = {
      questionIds: gameState.quiz.questionIds,
      currentIndex: gameState.quiz.currentIndex,
      questionDeadlineAt: gameState.quiz.questionDeadlineAt,
      revealDeadlineAt: gameState.quiz.revealDeadlineAt,
      scores: gameState.quiz.scores,
    };
  } else if (gameType === 'connect-four' && gameState.c4) {
    base.c4 = gameState.c4;
  }

  return base;
}

export function buildHydratedRoomData(
  roomDocData: FirestoreRoomDoc,
  memberDocs: Record<string, FirestoreRoomMemberDoc>,
  sessionDocData: FirestoreGameSessionDoc | null,
  submissions: FirestoreSubmissionDoc[]
): RoomData {
  const players: Record<string, PlayerInfo> = {};
  for (const [uid, member] of Object.entries(memberDocs)) {
    if (!roomDocData.memberUids[uid]) continue;
    players[uid] = {
      uid: member.uid,
      name: member.name,
      seatIndex: member.seatIndex,
      isHost: member.uid === roomDocData.hostId || member.isHost,
      connected: member.connected,
      joinedAt: timestampToMillis(member.joinedAt),
      lastSeen: timestampToMillis(member.lastSeen),
      score: member.score ?? 0,
    };
  }

  const gameState: RoomGameState = sessionDocData
    ? {
        phase: sessionDocData.phase,
        round: sessionDocData.round,
        startedAt: sessionDocData.startedAt,
        ...(sessionDocData.ttt ? { ttt: sessionDocData.ttt } : {}),
        ...(sessionDocData.c4 ? { c4: sessionDocData.c4 } : {}),
      }
    : {
        phase: 'waiting',
        round: 0,
        startedAt: 0,
      };

  if (sessionDocData?.rps) {
    const commits: Record<string, RpsCommit> = {};
    const reveals: Record<string, RpsReveal> = {};
    for (const sub of submissions) {
      if (
        sub.round !== sessionDocData.round ||
        sub.matchStartedAt !== sessionDocData.startedAt
      ) {
        continue;
      }
      if (sub.type === 'rps_commit' && sub.hash) {
        commits[sub.uid] = {
          hash: sub.hash,
          committedAt: timestampToMillis(sub.submittedAt),
        };
      } else if (sub.type === 'rps_reveal' && sub.choice && sub.salt) {
        reveals[sub.uid] = {
          choice: sub.choice,
          salt: sub.salt,
        };
      }
    }
    gameState.rps = {
      p1Uid: sessionDocData.rps.p1Uid,
      p2Uid: sessionDocData.rps.p2Uid,
      deadlineAt: sessionDocData.rps.deadlineAt,
      outcome: sessionDocData.rps.outcome ?? null,
      stats: sessionDocData.rps.stats,
      commits,
      reveals,
    };
  }

  if (sessionDocData?.quiz) {
    const answers: Record<string, Record<string, QuizAnswerSubmission>> = {};
    for (const sub of submissions) {
      if (
        sub.type === 'quiz_answer' &&
        sub.matchStartedAt === sessionDocData.startedAt &&
        typeof sub.qIdx === 'number' &&
        typeof sub.selectedIndex === 'number'
      ) {
        const key = String(sub.qIdx);
        if (!answers[key]) answers[key] = {};
        answers[key][sub.uid] = {
          selectedIndex: sub.selectedIndex,
          answeredAt: sub.answeredAt ?? timestampToMillis(sub.submittedAt),
        };
      }
    }
    gameState.quiz = {
      questionIds: sessionDocData.quiz.questionIds,
      currentIndex: sessionDocData.quiz.currentIndex,
      questionDeadlineAt: sessionDocData.quiz.questionDeadlineAt,
      revealDeadlineAt: sessionDocData.quiz.revealDeadlineAt,
      scores: sessionDocData.quiz.scores,
      answers,
    };
  }

  return {
    code: roomDocData.code,
    hostId: roomDocData.hostId,
    gameType: roomDocData.gameType,
    maxPlayers: roomDocData.maxPlayers,
    status: roomDocData.status as RoomStatus,
    createdAt: timestampToMillis(roomDocData.createdAt),
    updatedAt: timestampToMillis(roomDocData.updatedAt),
    seats: roomDocData.seats,
    players,
    gameState,
  };
}

async function ensurePlayerProfile(uid: string, cleanName: string): Promise<void> {
  const playerRef = doc(db, 'players', uid);
  const existing = await getDoc(playerRef);
  if (!existing.exists()) {
    await setDoc(playerRef, {
      uid,
      displayName: cleanName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else if (existing.data()?.displayName !== cleanName) {
    await updateDoc(playerRef, {
      displayName: cleanName,
      updatedAt: serverTimestamp(),
    });
  }
}

export async function loadRoomSnapshot(
  roomCode: string,
  uid: string
): Promise<{
  exists: boolean;
  isMember: boolean;
  status: RoomStatus | null;
  room: RoomData | null;
}> {
  const code = normalizeRoomCode(roomCode);
  const roomRef = doc(db, 'rooms', code);

  let roomSnap;
  try {
    roomSnap = await getDoc(roomRef);
  } catch (err) {
    // Reading an active 'playing' room as a non-member is blocked by security rules
    const rawCode = (err as { code?: string })?.code ?? '';
    if (rawCode === 'permission-denied') {
      return { exists: true, isMember: false, status: 'playing', room: null };
    }
    throw err;
  }

  if (!roomSnap.exists()) {
    return { exists: false, isMember: false, status: null, room: null };
  }

  const roomDocData = roomSnap.data({ serverTimestamps: 'estimate' }) as FirestoreRoomDoc;
  if (!roomDocData.memberUids?.[uid]) {
    return {
      exists: true,
      isMember: false,
      status: roomDocData.status,
      room: null,
    };
  }

  const memberIds = Object.keys(roomDocData.memberUids);
  const [memberSnaps, sessionSnap, subSnaps] = await Promise.all([
    Promise.all(memberIds.map((mUid) => getDoc(doc(db, 'rooms', code, 'members', mUid)))),
    getDoc(doc(db, 'rooms', code, 'sessions', 'current')),
    getDocs(
      query(
        collection(db, 'rooms', code, 'submissions'),
        where('allowedUids', 'array-contains', uid)
      )
    ),
  ]);

  const memberDocs: Record<string, FirestoreRoomMemberDoc> = {};
  for (const snap of memberSnaps) {
    if (snap.exists()) {
      const data = snap.data({ serverTimestamps: 'estimate' }) as FirestoreRoomMemberDoc;
      memberDocs[data.uid] = data;
    }
  }

  const sessionDocData = sessionSnap.exists()
    ? (sessionSnap.data({ serverTimestamps: 'estimate' }) as FirestoreGameSessionDoc)
    : null;

  const submissions = subSnaps.docs.map(
    (d) => d.data({ serverTimestamps: 'estimate' }) as FirestoreSubmissionDoc
  );

  return {
    exists: true,
    isMember: true,
    status: roomDocData.status,
    room: buildHydratedRoomData(roomDocData, memberDocs, sessionDocData, submissions),
  };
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
  await ensurePlayerProfile(user.uid, cleanName);

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateRoomCode();
    const roomRef = doc(db, 'rooms', code);
    const memberRef = doc(db, 'rooms', code, 'members', user.uid);
    const sessionRef = doc(db, 'rooms', code, 'sessions', 'current');

    let sawCollision = false;
    try {
      await runTransaction(db, async (tx) => {
        const existing = await tx.get(roomRef);
        if (existing.exists()) {
          sawCollision = true;
          throw new Error('ROOM_CODE_COLLISION');
        }

        tx.set(roomRef, {
          code,
          hostId: user.uid,
          gameType: params.gameType,
          maxPlayers: clampedMax,
          status: 'waiting',
          seats: { '0': user.uid },
          memberUids: { [user.uid]: true },
          memberNames: { [user.uid]: cleanName },
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        tx.set(memberRef, {
          uid: user.uid,
          name: cleanName,
          seatIndex: 0,
          isHost: true,
          connected: true,
          joinedAt: serverTimestamp(),
          lastSeen: serverTimestamp(),
          score: 0,
        });

        tx.set(sessionRef, {
          phase: 'waiting',
          gameType: params.gameType,
          round: 0,
          startedAt: 0,
          updatedAt: serverTimestamp(),
        });
      });

      const hydrated = await loadRoomSnapshot(code, user.uid);
      if (hydrated.room) {
        saveActiveRoomCode(code);
        return hydrated.room;
      }
    } catch (err) {
      if (sawCollision) {
        continue;
      }
      throw err;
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
  await ensurePlayerProfile(user.uid, cleanName);

  const roomRef = doc(db, 'rooms', code);
  const memberRef = doc(db, 'rooms', code, 'members', user.uid);

  try {
    await runTransaction(db, async (tx) => {
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) {
        throw new RoomActionError(
          `Room "${code}" does not exist. Check the code and try again.`
        );
      }

      const room = roomSnap.data({ serverTimestamps: 'estimate' }) as FirestoreRoomDoc;

      // Reconnection if already a member
      if (room.memberUids?.[user.uid]) {
        const memberSnap = await tx.get(memberRef);
        if (memberSnap.exists()) {
          tx.update(memberRef, {
            name: cleanName,
            connected: true,
            lastSeen: serverTimestamp(),
          });
          return;
        }
      }

      if (room.status !== 'waiting') {
        throw new RoomActionError(
          'This room is already in a match and cannot accept new players.'
        );
      }

      const lowerRequested = cleanName.toLowerCase();
      const duplicateName = Object.entries(room.memberNames || {}).some(
        ([uid, existingName]) =>
          uid !== user.uid && existingName.trim().toLowerCase() === lowerRequested
      );
      if (duplicateName) {
        throw new RoomActionError(
          `The name "${cleanName}" is already taken in room ${code}. Choose another display name.`
        );
      }

      let claimedSeat: number | null = null;
      for (let seat = 0; seat < room.maxPlayers; seat++) {
        if (!room.seats?.[String(seat)]) {
          claimedSeat = seat;
          break;
        }
      }

      if (claimedSeat === null) {
        throw new RoomActionError(
          `Room "${code}" is full (${room.maxPlayers}/${room.maxPlayers} players).`
        );
      }

      tx.update(roomRef, {
        seats: {
          ...room.seats,
          [String(claimedSeat)]: user.uid,
        },
        memberUids: {
          ...room.memberUids,
          [user.uid]: true,
        },
        memberNames: {
          ...room.memberNames,
          [user.uid]: cleanName,
        },
        updatedAt: serverTimestamp(),
      });

      tx.set(memberRef, {
        uid: user.uid,
        name: cleanName,
        seatIndex: claimedSeat,
        isHost: room.hostId === user.uid,
        connected: true,
        joinedAt: serverTimestamp(),
        lastSeen: serverTimestamp(),
        score: 0,
      });
    });
  } catch (err) {
    if (err instanceof RoomActionError) {
      throw err;
    }
    const rawCode = (err as { code?: string })?.code ?? '';
    if (rawCode === 'permission-denied') {
      // Distinguish active non-member room vs actual rules configuration error
      const testRoomRead = await getDoc(roomRef).catch((readErr) => readErr);
      if (testRoomRead instanceof Error && (testRoomRead as { code?: string }).code === 'permission-denied') {
        throw new RoomActionError(
          'This room is already in a match or unavailable to new players.',
          err
        );
      }
    }
    throw err;
  }

  saveActiveRoomCode(code);
  const hydrated = await loadRoomSnapshot(code, user.uid);
  if (!hydrated.room) {
    throw new RoomActionError('Joined room, but could not load room state.');
  }
  return hydrated.room;
}

export function subscribeToRoom(params: {
  roomCode: string;
  uid: string;
  onUpdate: (room: RoomData | null) => void;
  onError: (err: unknown) => void;
}): () => void {
  const { roomCode, uid, onUpdate, onError } = params;
  const roomRef = doc(db, 'rooms', roomCode);
  const sessionRef = doc(db, 'rooms', roomCode, 'sessions', 'current');
  const myMemberRef = doc(db, 'rooms', roomCode, 'members', uid);
  const submissionsQuery = query(
    collection(db, 'rooms', roomCode, 'submissions'),
    where('allowedUids', 'array-contains', uid)
  );

  let disposed = false;
  let roomDocData: FirestoreRoomDoc | null = null;
  let roomLoaded = false;
  let sessionDocData: FirestoreGameSessionDoc | null = null;
  let sessionLoaded = false;
  let submissions: FirestoreSubmissionDoc[] = [];
  const memberDocs: Record<string, FirestoreRoomMemberDoc> = {};
  const memberUnsubs = new Map<string, () => void>();
  let markedOnline = false;

  const emitIfReady = () => {
    if (disposed || !roomLoaded) return;
    if (!roomDocData || !roomDocData.memberUids?.[uid]) {
      onUpdate(null);
      return;
    }
    if (!sessionLoaded) return;
    const expectedUids = Object.keys(roomDocData.memberUids);
    const allMembersLoaded = expectedUids.every((mUid) => Boolean(memberDocs[mUid]));
    if (!allMembersLoaded) return;

    onUpdate(buildHydratedRoomData(roomDocData, memberDocs, sessionDocData, submissions));
  };

  const syncMemberListeners = (targetUids: string[]) => {
    const targetSet = new Set(targetUids);

    for (const [existingUid, unsub] of memberUnsubs.entries()) {
      if (!targetSet.has(existingUid)) {
        unsub();
        memberUnsubs.delete(existingUid);
        delete memberDocs[existingUid];
      }
    }

    for (const mUid of targetUids) {
      if (memberUnsubs.has(mUid)) continue;
      const mRef = doc(db, 'rooms', roomCode, 'members', mUid);
      const unsub = onSnapshot(
        mRef,
        (snap) => {
          if (snap.exists()) {
            memberDocs[mUid] = snap.data({
              serverTimestamps: 'estimate',
            }) as FirestoreRoomMemberDoc;
          } else {
            delete memberDocs[mUid];
          }
          emitIfReady();
        },
        (err) => {
          if ((err as { code?: string })?.code === 'permission-denied') {
            try {
              handleFirestoreError(err, OperationType.GET, `rooms/${roomCode}/members/${mUid}`);
            } catch {
              // Forward to onError below
            }
          }
          onError(err);
        }
      );
      memberUnsubs.set(mUid, unsub);
    }
  };

  const updateMyPresence = (connected: boolean) => {
    if (disposed || !roomDocData?.memberUids?.[uid]) return;
    void updateDoc(myMemberRef, {
      connected,
      lastSeen: serverTimestamp(),
    }).catch(() => undefined);
  };

  const unsubRoom = onSnapshot(
    roomRef,
    (snap) => {
      roomLoaded = true;
      if (!snap.exists()) {
        roomDocData = null;
        syncMemberListeners([]);
        emitIfReady();
        return;
      }

      roomDocData = snap.data({ serverTimestamps: 'estimate' }) as FirestoreRoomDoc;
      if (!roomDocData.memberUids?.[uid]) {
        syncMemberListeners([]);
        emitIfReady();
        return;
      }

      syncMemberListeners(Object.keys(roomDocData.memberUids));

      if (!markedOnline) {
        markedOnline = true;
        updateMyPresence(true);
      }

      emitIfReady();
    },
    (err) => {
      if ((err as { code?: string })?.code === 'permission-denied') {
        try {
          handleFirestoreError(err, OperationType.GET, `rooms/${roomCode}`);
        } catch {
          // Forward cleanly
        }
      }
      onError(err);
    }
  );

  const unsubSession = onSnapshot(
    sessionRef,
    (snap) => {
      sessionLoaded = true;
      sessionDocData = snap.exists()
        ? (snap.data({ serverTimestamps: 'estimate' }) as FirestoreGameSessionDoc)
        : null;
      emitIfReady();
    },
    (err) => {
      if ((err as { code?: string })?.code === 'permission-denied') {
        try {
          handleFirestoreError(err, OperationType.GET, `rooms/${roomCode}/sessions/current`);
        } catch {
          // Forward cleanly
        }
      }
      onError(err);
    }
  );

  const unsubSubmissions = onSnapshot(
    submissionsQuery,
    (querySnap) => {
      submissions = querySnap.docs.map(
        (d) => d.data({ serverTimestamps: 'estimate' }) as FirestoreSubmissionDoc
      );
      emitIfReady();
    },
    (err) => {
      if ((err as { code?: string })?.code === 'permission-denied') {
        try {
          handleFirestoreError(err, OperationType.LIST, `rooms/${roomCode}/submissions`);
        } catch {
          // Forward cleanly
        }
      }
      onError(err);
    }
  );

  const heartbeatId = window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      updateMyPresence(true);
    }
  }, 25000);

  const handleVisibility = () => {
    updateMyPresence(document.visibilityState === 'visible');
  };

  const handlePageHide = () => {
    updateMyPresence(false);
  };

  document.addEventListener('visibilitychange', handleVisibility);
  window.addEventListener('pagehide', handlePageHide);

  return () => {
    disposed = true;
    window.clearInterval(heartbeatId);
    document.removeEventListener('visibilitychange', handleVisibility);
    window.removeEventListener('pagehide', handlePageHide);
    unsubRoom();
    unsubSession();
    unsubSubmissions();
    for (const unsub of memberUnsubs.values()) {
      unsub();
    }
    memberUnsubs.clear();
  };
}

export async function leaveRoom(roomCode: string): Promise<void> {
  const code = normalizeRoomCode(roomCode);
  const user = await ensureAnonymousAuth();
  const roomRef = doc(db, 'rooms', code);
  const myMemberRef = doc(db, 'rooms', code, 'members', user.uid);
  const sessionRef = doc(db, 'rooms', code, 'sessions', 'current');

  await runTransaction(db, async (tx) => {
    const roomSnap = await tx.get(roomRef);
    if (!roomSnap.exists()) return;

    const room = roomSnap.data({ serverTimestamps: 'estimate' }) as FirestoreRoomDoc;
    if (!room.memberUids?.[user.uid]) return;

    const mySnap = await tx.get(myMemberRef);
    const remainingUids = Object.keys(room.memberUids).filter((id) => id !== user.uid);

    if (remainingUids.length === 0) {
      if (mySnap.exists()) {
        tx.delete(myMemberRef);
      }
      tx.delete(sessionRef);
      tx.delete(roomRef);
      return;
    }

    let nextHostId = room.hostId;
    let promotedMemberRef: ReturnType<typeof doc> | null = null;

    if (room.hostId === user.uid) {
      const remainingSnaps = await Promise.all(
        remainingUids.map((id) => tx.get(doc(db, 'rooms', code, 'members', id)))
      );
      const candidates = remainingSnaps
        .filter((s) => s.exists())
        .map((s) => s.data({ serverTimestamps: 'estimate' }) as FirestoreRoomMemberDoc)
        .sort((a, b) => a.seatIndex - b.seatIndex);

      const chosen = candidates.find((c) => c.connected) || candidates[0];
      if (chosen) {
        nextHostId = chosen.uid;
        promotedMemberRef = doc(db, 'rooms', code, 'members', chosen.uid);
      } else {
        nextHostId = remainingUids[0];
      }
    }

    const nextSeats: Record<string, string> = {};
    for (const [seatKey, seatUid] of Object.entries(room.seats || {})) {
      if (seatUid !== user.uid) {
        nextSeats[seatKey] = seatUid;
      }
    }

    const nextMemberUids: Record<string, boolean> = {};
    const nextMemberNames: Record<string, string> = {};
    for (const rUid of remainingUids) {
      nextMemberUids[rUid] = true;
      nextMemberNames[rUid] = room.memberNames?.[rUid] || 'Player';
    }

    const roomUpdates: Record<string, unknown> = {
      seats: nextSeats,
      memberUids: nextMemberUids,
      memberNames: nextMemberNames,
      updatedAt: serverTimestamp(),
    };
    if (nextHostId !== room.hostId) {
      roomUpdates.hostId = nextHostId;
    }

    tx.update(roomRef, roomUpdates);
    if (promotedMemberRef) {
      tx.update(promotedMemberRef, {
        isHost: true,
        lastSeen: serverTimestamp(),
      });
    }
    if (mySnap.exists()) {
      tx.delete(myMemberRef);
    }
  });

  saveActiveRoomCode(null);
}

export async function updateRoomGame(roomCode: string, gameType: GameId): Promise<void> {
  const user = await ensureAnonymousAuth();
  const roomRef = doc(db, 'rooms', roomCode);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) {
      throw new RoomActionError('Room no longer exists.');
    }
    const room = snap.data() as FirestoreRoomDoc;
    if (room.hostId !== user.uid) {
      throw new RoomActionError('Only the room host can change the selected game.');
    }
    if (room.status !== 'waiting') {
      throw new RoomActionError('Cannot change the game after the match has started.');
    }
    tx.update(roomRef, {
      gameType,
      updatedAt: serverTimestamp(),
    });
  });
}

export async function updateRoomMaxPlayers(roomCode: string, maxPlayers: number): Promise<void> {
  const user = await ensureAnonymousAuth();
  const roomRef = doc(db, 'rooms', roomCode);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) {
      throw new RoomActionError('Room no longer exists.');
    }
    const room = snap.data() as FirestoreRoomDoc;
    if (room.hostId !== user.uid) {
      throw new RoomActionError('Only the room host can update the player limit.');
    }
    const currentCount = Object.keys(room.memberUids || {}).length;
    if (maxPlayers < currentCount) {
      throw new RoomActionError(
        `Cannot set max players below the ${currentCount} players currently in the room.`
      );
    }
    tx.update(roomRef, {
      maxPlayers: Math.min(4, Math.max(2, maxPlayers)),
      updatedAt: serverTimestamp(),
    });
  });
}

export async function startGame(roomCode: string): Promise<void> {
  const user = await ensureAnonymousAuth();
  const roomRef = doc(db, 'rooms', roomCode);
  const sessionRef = doc(db, 'rooms', roomCode, 'sessions', 'current');
  const { createInitialRoomGameState } = await import('./gameEngines');

  await runTransaction(db, async (tx) => {
    const roomSnap = await tx.get(roomRef);
    if (!roomSnap.exists()) {
      throw new RoomActionError('Room no longer exists.');
    }

    const room = roomSnap.data({ serverTimestamps: 'estimate' }) as FirestoreRoomDoc;
    if (room.hostId !== user.uid) {
      throw new RoomActionError('Only the room host can start the game.');
    }
    if (room.status !== 'waiting') {
      throw new RoomActionError('Match is already in progress.');
    }

    const memberIds = Object.keys(room.memberUids || {});
    const memberSnaps = await Promise.all(
      memberIds.map((mUid) => tx.get(doc(db, 'rooms', roomCode, 'members', mUid)))
    );

    const players: PlayerInfo[] = memberSnaps
      .filter((s) => s.exists())
      .map((s) => {
        const d = s.data({ serverTimestamps: 'estimate' }) as FirestoreRoomMemberDoc;
        return {
          uid: d.uid,
          name: d.name,
          seatIndex: d.seatIndex,
          isHost: d.isHost,
          connected: d.connected,
          joinedAt: timestampToMillis(d.joinedAt),
          lastSeen: timestampToMillis(d.lastSeen),
          score: d.score ?? 0,
        };
      })
      .sort((a, b) => a.seatIndex - b.seatIndex);

    const minRequired = 2;
    const maxAllowed = room.gameType === 'quiz-battle' ? 4 : 2;

    if (players.length < minRequired) {
      throw new RoomActionError('At least 2 players must join before starting the game.');
    }

    if (players.length > maxAllowed) {
      throw new RoomActionError(
        `This game supports up to ${maxAllowed} players. Switch to Quiz Battle for ${players.length} players.`
      );
    }

    const initialGameState = createInitialRoomGameState(room.gameType, players);
    const sessionDoc = stripGameStateForSessionDoc(initialGameState, room.gameType);

    tx.update(roomRef, {
      status: 'playing',
      updatedAt: serverTimestamp(),
    });
    tx.set(sessionRef, sessionDoc);
  });
}

export async function returnToLobby(roomCode: string): Promise<void> {
  const user = await ensureAnonymousAuth();
  const roomRef = doc(db, 'rooms', roomCode);
  const sessionRef = doc(db, 'rooms', roomCode, 'sessions', 'current');

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return;

    const room = snap.data() as FirestoreRoomDoc;
    if (room.hostId !== user.uid) {
      throw new RoomActionError('Only the room host can return everyone to the waiting room.');
    }
    if (room.status === 'waiting') return;

    tx.update(roomRef, {
      status: 'waiting',
      updatedAt: serverTimestamp(),
    });
    tx.set(sessionRef, {
      phase: 'waiting',
      gameType: room.gameType,
      round: 0,
      startedAt: 0,
      updatedAt: serverTimestamp(),
    });
  });
}

export { getSortedPlayers };
