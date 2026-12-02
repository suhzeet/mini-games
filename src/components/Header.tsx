import { useState } from 'react';
import { Menu, User, X } from 'lucide-react';
import { AppView } from '../types/game';

interface HeaderProps {
  currentView: AppView;
  activeRoomCode: string | null;
  playerName?: string;
  onNavigate: (view: AppView, sectionId?: string) => void;
}

export function Header({
  currentView,
  activeRoomCode,
  playerName,
  onNavigate,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLink = (view: AppView, sectionId?: string) => {
    setMobileOpen(false);
    onNavigate(view, sectionId);
  };

  const trimmedName = playerName?.trim() || '';
  const initial = trimmedName ? trimmedName.charAt(0).toUpperCase() : '';

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5E7EB] bg-white/95 backdrop-blur-sm">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Minimal PlayWithSuz logo mark & wordmark */}
        <button
          type="button"
          onClick={() => handleLink('home')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] rounded-md py-1"
        >
          <svg
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
            className="w-7 h-7 shrink-0"
          >
            <rect width="28" height="28" rx="8" fill="#6366F1" />
            <path
              d="M8.5 8.5L12 12M12 8.5L8.5 12"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="18.25" cy="18.25" r="2.25" stroke="#FFFFFF" strokeWidth="2" />
            <circle cx="18.25" cy="10.25" r="1.4" fill="#FFFFFF" fillOpacity="0.7" />
            <circle cx="10.25" cy="18.25" r="1.4" fill="#FFFFFF" fillOpacity="0.7" />
          </svg>
          <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#171717]">
            PlayWith<span className="text-[#6366F1]">Suz</span>
          </span>
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#737373]"
        >
          <button
            type="button"
            onClick={() => handleLink('home', 'games')}
            className="hover:text-[#171717] transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1"
          >
            Games
          </button>
          <button
            type="button"
            onClick={() => handleLink('home', 'how-to-play')}
            className="hover:text-[#171717] transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1"
          >
            How to Play
          </button>
          <button
            type="button"
            onClick={() => handleLink('create')}
            className={`hover:text-[#171717] transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 ${
              currentView === 'create' ? 'text-[#171717] font-semibold' : ''
            }`}
          >
            Create Room
          </button>
          <button
            type="button"
            onClick={() => handleLink('join')}
            className={`hover:text-[#171717] transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 ${
              currentView === 'join' ? 'text-[#171717] font-semibold' : ''
            }`}
          >
            Join Room
          </button>
        </nav>

        {/* Zone 3: Minimal user/profile area + active room shortcut if inside a room */}
        <div className="flex items-center gap-2.5 shrink-0">
          {activeRoomCode && currentView !== 'waiting' && currentView !== 'playing' && (
            <button
              type="button"
              onClick={() => handleLink('waiting')}
              className="px-3.5 py-1.5 rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2"
            >
              Room {activeRoomCode}
            </button>
          )}

          <div
            className="hidden sm:flex items-center gap-2 pl-1 text-sm text-[#171717]"
            title={trimmedName ? `Playing as ${trimmedName}` : 'Guest player'}
          >
            <span className="w-7 h-7 rounded-full bg-[#EEF2FF] text-[#4F46E5] font-semibold text-xs flex items-center justify-center shrink-0">
              {initial || <User className="w-3.5 h-3.5" />}
            </span>
            <span className="text-sm font-medium text-[#171717] max-w-[120px] truncate">
              {trimmedName || 'Guest'}
            </span>
          </div>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg text-[#737373] hover:text-[#171717] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#E5E7EB] bg-white px-4 py-3 flex flex-col gap-1">
          <div className="px-3 py-2 flex items-center gap-2 text-xs text-[#737373] border-b border-[#E5E7EB] mb-1">
            <span className="w-6 h-6 rounded-full bg-[#EEF2FF] text-[#4F46E5] font-semibold text-xs flex items-center justify-center shrink-0">
              {initial || <User className="w-3 h-3" />}
            </span>
            <span className="font-medium text-[#171717] truncate">
              {trimmedName || 'Guest'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => handleLink('home', 'games')}
            className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#171717] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
          >
            Games
          </button>
          <button
            type="button"
            onClick={() => handleLink('home', 'how-to-play')}
            className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#171717] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
          >
            How to Play
          </button>
          <button
            type="button"
            onClick={() => handleLink('create')}
            className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#171717] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
          >
            Create Room
          </button>
          <button
            type="button"
            onClick={() => handleLink('join')}
            className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#171717] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
          >
            Join Room
          </button>
        </div>
      )}
    </header>
  );
}
