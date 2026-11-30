import { AppView } from '../types/game';

interface FooterProps {
  onNavigate: (view: AppView, sectionId?: string) => void;
  onOpenSetupGuide: () => void;
}

export function Footer({ onNavigate, onOpenSetupGuide }: FooterProps) {
  return (
    <footer className="border-t border-[#E5E7EB] bg-white mt-auto">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 text-sm">
          <span className="font-display font-bold text-[#171717]">
            PlayWith<span className="text-[#6366F1]">Suz</span>
          </span>
          <span aria-hidden="true" className="text-[#E5E7EB]">
            ·
          </span>
          <span className="text-xs text-[#737373]">playwithsuz.netlify.app</span>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs sm:text-sm text-[#737373]">
          <button
            type="button"
            onClick={() => onNavigate('home', 'games')}
            className="hover:text-[#171717] transition-colors whitespace-nowrap cursor-pointer"
          >
            Games
          </button>
          <button
            type="button"
            onClick={() => onNavigate('create')}
            className="hover:text-[#171717] transition-colors whitespace-nowrap cursor-pointer"
          >
            Create Room
          </button>
          <button
            type="button"
            onClick={() => onNavigate('join')}
            className="hover:text-[#171717] transition-colors whitespace-nowrap cursor-pointer"
          >
            Join Room
          </button>
          <button
            type="button"
            onClick={onOpenSetupGuide}
            className="hover:text-[#6366F1] transition-colors whitespace-nowrap cursor-pointer"
          >
            Firebase Setup
          </button>
        </div>
      </div>
    </footer>
  );
}
