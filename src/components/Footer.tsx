import { AppView } from '../types/game';

interface FooterProps {
  onNavigate: (view: AppView, sectionId?: string) => void;
  onOpenSetupGuide: () => void;
}

export function Footer({ onNavigate, onOpenSetupGuide }: FooterProps) {
  return (
    <footer className="border-t border-slate-800/80 bg-[#070B16] mt-auto">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div>
          <p className="font-display text-base font-bold text-white">Friends Game Hub</p>
          <p className="text-xs text-slate-400 mt-1">
            Private multiplayer rooms for 2 to 4 players · Built with React and Firebase
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs sm:text-sm text-slate-400">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="hover:text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => onNavigate('create')}
            className="hover:text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            Create Room
          </button>
          <button
            type="button"
            onClick={() => onNavigate('join')}
            className="hover:text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            Join Room
          </button>
          <button
            type="button"
            onClick={onOpenSetupGuide}
            className="text-cyan-400 hover:text-cyan-300 transition-colors whitespace-nowrap cursor-pointer"
          >
            Firebase Setup Guide
          </button>
        </div>
      </div>
    </footer>
  );
}
