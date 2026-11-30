import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { get, ref } from 'firebase/database';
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
import { auth, rtdb, subscribeRtdbConnection } from './lib/firebase';
import { getSavedRoomCode, saveActiveRoomCode, subscribeToRoom } from './lib/roomService';
import { AppView, GameId, RoomData } from './types/game';

function GameHubApp() {
  const [view, setView] = useState<AppView>('home');
  const [preselectedGame, setPreselectedGame] = useState<GameId>('tic-tac-toe');
  const [prefilledRoomCode, setPrefilledRoomCode] = useState<string>('');
  const [currentUid, setCurrentUid] = useState<string | null>(null);
  const [authInitialized, setAuthInitialized] = useState(false);
  const [rtdbConnected, setRtdbConnected] = useState(false);

  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(() => getSavedRoomCode());
  const [roomData, setRoomData] = useState<RoomData | null>(null);
  const [restoringRoom, setRestoringRoom] = useState<boolean>(() => Boolean(getSavedRoomCode()));
  const [setupModalOpen, setSetupModalOpen] = useState(false);

  // Track Firebase Auth state
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUid(user?.uid ?? null);
      setAuthInitialized(true);
    });
    const unsubConn = subscribeRtdbConnection((connected) => {
      setRtdbConnected(connected);
    });
    return () => {
      unsubAuth();
      unsubConn();
    };
  }, []);

  // Attempt to restore saved/URL room session once auth initializes
  useEffect(() => {
    if (!authInitialized) return;
    const savedCode = getSavedRoomCode();
    if (!savedCode) {
      setRestoringRoom(false);
      return;
    }

    if (!currentUid) {
      // Invited via URL link (?room=XXXXXX) as a fresh guest
      setPrefilledRoomCode(savedCode);
      setActiveRoomCode(null);
      setView('join');
      setRestoringRoom(false);
      return;
    }

    let cancelled = false;
    void get(ref(rtdb, `rooms/${savedCode}`))
      .then((snap) => {
        if (cancelled) return;
        if (!snap.exists()) {
          saveActiveRoomCode(null);
          setActiveRoomCode(null);
          setRestoringRoom(false);
          return;
        }
        const data = snap.val() as RoomData;
        if (data.players && data.players[currentUid]) {
          setActiveRoomCode(savedCode);
          setRoomData(data);
          setView(data.status === 'playing' ? 'playing' : 'waiting');
        } else {
          // Link shared with another user who isn't in the room yet
          setPrefilledRoomCode(savedCode);
          setActiveRoomCode(null);
          setView('join');
        }
        setRestoringRoom(false);
      })
      .catch(() => {
        if (!cancelled) {
          setActiveRoomCode(null);
          setRestoringRoom(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authInitialized, currentUid]);

  // Real-time room subscription
  useEffect(() => {
    if (!activeRoomCode || !currentUid) return;

    const unsubscribe = subscribeToRoom({
      roomCode: activeRoomCode,
      uid: currentUid,
      onUpdate: (data) => {
        if (!data) {
          saveActiveRoomCode(null);
          setActiveRoomCode(null);
          setRoomData(null);
          setView('home');
          return;
        }
        if (!data.players || !data.players[currentUid]) {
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
    if (nextView === 'create') {
      setPreselectedGame('tic-tac-toe');
    }
    setView(nextView);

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
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRoomEntered = (room: RoomData) => {
    setRoomData(room);
    setActiveRoomCode(room.code);
    setCurrentUid(auth.currentUser?.uid ?? currentUid);
    setView(room.status === 'playing' ? 'playing' : 'waiting');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLeftRoom = () => {
    saveActiveRoomCode(null);
    setActiveRoomCode(null);
    setRoomData(null);
    setPrefilledRoomCode('');
    setView('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#080D1A] text-slate-100">
      <Header
        currentView={view}
        activeRoomCode={activeRoomCode}
        onNavigate={handleNavigate}
      />

      <main className="flex-1">
        {restoringRoom ? (
          <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-slate-400">
            <Loader2 className="w-7 h-7 animate-spin text-cyan-400" />
            <p className="text-sm">Reconnecting to room session...</p>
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
            rtdbConnected={rtdbConnected}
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
      <GameHubApp />
    </ErrorBoundary>
  );
}
