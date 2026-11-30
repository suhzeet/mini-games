import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { CreateRoomPage } from './components/CreateRoomPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FirebaseSetupModal } from './components/FirebaseSetupModal';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomePage } from './components/HomePage';
import { JoinRoomPage } from './components/JoinRoomPage';
import { MatchArenaPage } from './components/MatchArenaPage';
import { WaitingRoomPage } from './components/WaitingRoomPage';
import { auth, subscribeNetworkConnection } from './lib/firebase';
import {
  getRoomCodeFromLocation,
  getSavedPlayerName,
  getSavedRoomCode,
  loadRoomSnapshot,
  saveActiveRoomCode,
  subscribeToRoom,
} from './lib/roomService';
import { AppView, GameId, RoomData } from './types/game';

function resolveInitialRoute(): { view: AppView; joinCode: string } {
  if (typeof window === 'undefined') {
    return { view: 'home', joinCode: '' };
  }
  const path = window.location.pathname.toLowerCase();
  const urlRoomCode = getRoomCodeFromLocation();

  if (path === '/create' || path === '/create/') {
    return { view: 'create', joinCode: '' };
  }
  if (path === '/join' || path === '/join/' || path.startsWith('/join/')) {
    return { view: 'join', joinCode: urlRoomCode || '' };
  }
  if (urlRoomCode) {
    return { view: 'join', joinCode: urlRoomCode };
  }
  return { view: 'home', joinCode: '' };
}

function syncUrlForView(view: AppView, roomCode: string | null) {
  try {
    if (view === 'home' && window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    } else if (view === 'create' && window.location.pathname !== '/create') {
      window.history.pushState({}, '', '/create');
    } else if (view === 'join' && !window.location.pathname.startsWith('/join')) {
      window.history.pushState({}, '', '/join');
    } else if ((view === 'waiting' || view === 'playing') && roomCode) {
      const target = `/room/${roomCode}`;
      if (window.location.pathname !== target) {
        window.history.pushState({}, '', target);
      }
    }
  } catch {
    // Ignore history API restrictions
  }
}

function PlayWithSuzApp() {
  const initialRoute = resolveInitialRoute();
  const [view, setView] = useState<AppView>(initialRoute.view);
  const [preselectedGame, setPreselectedGame] = useState<GameId>('tic-tac-toe');
  const [prefilledRoomCode, setPrefilledRoomCode] = useState<string>(initialRoute.joinCode);
  const [currentUid, setCurrentUid] = useState<string | null>(null);
  const [authInitialized, setAuthInitialized] = useState(false);
  const [syncConnected, setSyncConnected] = useState(true);

  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [roomData, setRoomData] = useState<RoomData | null>(null);
  const [restoringRoom, setRestoringRoom] = useState<boolean>(() => Boolean(getSavedRoomCode()));
  const [setupModalOpen, setSetupModalOpen] = useState(false);

  const currentPlayerName =
    (currentUid && roomData?.players?.[currentUid]?.name) || getSavedPlayerName();

  // Track Firebase Auth state & Firestore network connectivity
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUid(user?.uid ?? null);
      setAuthInitialized(true);
    });
    const unsubConn = subscribeNetworkConnection((connected) => {
      setSyncConnected(connected);
    });
    return () => {
      unsubAuth();
      unsubConn();
    };
  }, []);

  // Support browser back/forward buttons on SPA paths
  useEffect(() => {
    const handlePopState = () => {
      const route = resolveInitialRoute();
      if (route.joinCode && activeRoomCode === route.joinCode && roomData) {
        setView(roomData.status === 'playing' ? 'playing' : 'waiting');
        return;
      }
      setPrefilledRoomCode(route.joinCode);
      setView(route.view);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [activeRoomCode, roomData]);

  // Attempt to restore saved/URL room session once auth initializes
  useEffect(() => {
    if (!authInitialized) return;
    const savedCode = getSavedRoomCode();
    if (!savedCode) {
      setRestoringRoom(false);
      return;
    }

    if (!currentUid) {
      // Invited via URL link (/room/XXXXXX or ?room=XXXXXX) as a fresh guest
      setPrefilledRoomCode(savedCode);
      setActiveRoomCode(null);
      setView('join');
      setRestoringRoom(false);
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const result = await loadRoomSnapshot(savedCode, currentUid);
        if (cancelled) return;

        if (!result.exists) {
          saveActiveRoomCode(null);
          setActiveRoomCode(null);
          setRestoringRoom(false);
          return;
        }

        if (result.isMember && result.room) {
          setActiveRoomCode(savedCode);
          setRoomData(result.room);
          setView(result.room.status === 'playing' ? 'playing' : 'waiting');
          setRestoringRoom(false);
          return;
        }

        // Link shared with another user who isn't in the room yet
        setPrefilledRoomCode(savedCode);
        setActiveRoomCode(null);
        setView('join');
        setRestoringRoom(false);
      } catch {
        if (!cancelled) {
          setActiveRoomCode(null);
          setRestoringRoom(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authInitialized, currentUid]);

  // Real-time room subscription (only after restoration confirms membership)
  useEffect(() => {
    if (restoringRoom || !activeRoomCode || !currentUid) return;

    const unsubscribe = subscribeToRoom({
      roomCode: activeRoomCode,
      uid: currentUid,
      onUpdate: (data) => {
        if (!data || !data.players || !data.players[currentUid]) {
          saveActiveRoomCode(null);
          setActiveRoomCode(null);
          setRoomData(null);
          setView('home');
          return;
        }
        setRoomData(data);
        setView((prev) => {
          if (prev === 'waiting' || prev === 'playing') {
            return data.status === 'playing' ? 'playing' : 'waiting';
          }
          return prev;
        });
      },
      onError: (err) => {
        console.error('Room subscription error:', err);
      },
    });

    return () => {
      unsubscribe();
    };
  }, [activeRoomCode, currentUid]);

  const handleNavigate = (nextView: AppView, sectionId?: string) => {
    const resolvedView =
      nextView === 'waiting' && roomData?.status === 'playing' ? 'playing' : nextView;
    if (resolvedView === 'create') {
      setPreselectedGame('tic-tac-toe');
    }
    setView(resolvedView);
    syncUrlForView(resolvedView, activeRoomCode);

    if (sectionId) {
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        }
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleCreateFromGame = (gameId?: GameId) => {
    if (gameId) setPreselectedGame(gameId);
    setView('create');
    syncUrlForView('create', activeRoomCode);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRoomEntered = (room: RoomData) => {
    const nextView = room.status === 'playing' ? 'playing' : 'waiting';
    setRoomData(room);
    setActiveRoomCode(room.code);
    setCurrentUid(auth.currentUser?.uid ?? currentUid);
    setView(nextView);
    syncUrlForView(nextView, room.code);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLeftRoom = () => {
    saveActiveRoomCode(null);
    setActiveRoomCode(null);
    setRoomData(null);
    setPrefilledRoomCode('');
    setView('home');
    syncUrlForView('home', null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#171717]">
      <Header
        currentView={view}
        activeRoomCode={activeRoomCode}
        playerName={currentPlayerName}
        onNavigate={handleNavigate}
      />

      <main className="flex-1">
        {restoringRoom ? (
          <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-[#737373]">
            <Loader2 className="w-6 h-6 animate-spin text-[#6366F1]" />
            <p className="text-sm">Reconnecting to PlayWithSuz room...</p>
          </div>
        ) : view === 'home' ? (
          <HomePage
            onCreateRoom={handleCreateFromGame}
            onJoinRoom={() => handleNavigate('join')}
          />
        ) : view === 'create' ? (
          <CreateRoomPage
            initialGameId={preselectedGame}
            onBack={() => handleNavigate('home')}
            onRoomCreated={handleRoomEntered}
            onOpenSetupGuide={() => setSetupModalOpen(true)}
          />
        ) : view === 'join' ? (
          <JoinRoomPage
            initialRoomCode={prefilledRoomCode}
            onBack={() => handleNavigate('home')}
            onRoomJoined={handleRoomEntered}
            onOpenSetupGuide={() => setSetupModalOpen(true)}
          />
        ) : view === 'waiting' && roomData && currentUid ? (
          <WaitingRoomPage
            room={roomData}
            currentUid={currentUid}
            syncConnected={syncConnected}
            onLeftRoom={handleLeftRoom}
          />
        ) : view === 'playing' && roomData && currentUid ? (
          <MatchArenaPage
            room={roomData}
            currentUid={currentUid}
            onLeftRoom={handleLeftRoom}
          />
        ) : (
          <HomePage
            onCreateRoom={handleCreateFromGame}
            onJoinRoom={() => handleNavigate('join')}
          />
        )}
      </main>

      <Footer
        onNavigate={handleNavigate}
        onOpenSetupGuide={() => setSetupModalOpen(true)}
      />

      <FirebaseSetupModal
        isOpen={setupModalOpen}
        onClose={() => setSetupModalOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PlayWithSuzApp />
    </ErrorBoundary>
  );
}
