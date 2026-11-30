import { useState } from 'react';
import { Gamepad2, Menu, X } from 'lucide-react';
import { AppView } from '../types/game';

interface HeaderProps {
  currentView: AppView;
  activeRoomCode: string | null;
  onNavigate: (view: AppView, sectionId?: string) => void;
}

export function Header({ currentView, activeRoomCode, onNavigate }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLink = (view: AppView, sectionId?: string) => {
    setMobileOpen(false);
    onNavigate(view, sectionId);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#080D1A]/90 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 md:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleLink('home')}
          className="flex items-center gap-2 sm:gap-2.5 text-left text-white hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-lg py-1"
        >
          <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-gradient-to-br from-indigo-500 via-blue-500 to-cyan-400 flex items-center justify-center text-white shadow-sm shrink-0">
            <Gamepad2 className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
          </span>
          <span className="font-display text-base sm:text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
            Friends Game Hub
          </span>
        </button>

        {/* Zone 2: Clean Single-Line Nav Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300"
        >
          <button
            type="button"
            onClick={() => handleLink('home')}
            className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 ${
              currentView === 'home'
                ? 'border-cyan-400 text-white'
                : 'border-transparent hover:border-slate-600'
            }`}
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => handleLink('home', 'available-games')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 border-transparent hover:border-slate-600"
          >
            Games
          </button>
          <button
            type="button"
            onClick={() => handleLink('home', 'how-to-play')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 border-transparent hover:border-slate-600"
          >
            How to Play
          </button>
          <button
            type="button"
            onClick={() => handleLink('join')}
            className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 ${
              currentView === 'join'
                ? 'border-cyan-400 text-white'
                : 'border-transparent hover:border-slate-600'
            }`}
          >
            Join Room
          </button>
        </nav>

        {/* Zone 3: Single Primary Action + Mobile Menu Button */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {activeRoomCode && currentView !== 'waiting' && currentView !== 'playing' ? (
            <button
              type="button"
              onClick={() => handleLink('waiting')}
              className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
            >
              Room {activeRoomCode}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleLink('create')}
              className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              Create Room
            </button>
          )}

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-800 bg-[#0D1322] px-4 py-3 flex flex-col gap-1">
          <button
            type="button"
            onClick={() => handleLink('home')}
            className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => handleLink('home', 'available-games')}
            className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            Games
          </button>
          <button
            type="button"
            onClick={() => handleLink('home', 'how-to-play')}
            className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            How to Play
          </button>
          <button
            type="button"
            onClick={() => handleLink('join')}
            className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            Join Room
          </button>
        </div>
      )}
    </header>
  );
}
