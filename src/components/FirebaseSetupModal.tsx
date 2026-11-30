import { useState } from 'react';
import { Check, Copy, ExternalLink, ShieldCheck, X } from 'lucide-react';
import { firebaseProjectId, rtdbDatabaseUrl } from '../lib/firebase';

interface FirebaseSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SAMPLE_RULES_SNIPPET = `{
  "rules": {
    ".read": false,
    ".write": false,
    "rooms": {
      ".read": false,
      "$roomCode": {
        ".read": "auth != null && $roomCode.matches(/^[A-Z0-9]{6}$/) && (!data.exists() || data.child('players').hasChild(auth.uid))",
        ".write": "auth != null && $roomCode.matches(/^[A-Z0-9]{6}$/) && ((!data.exists() && newData.exists() && newData.child('hostId').val() === auth.uid) || (data.exists() && !newData.exists() && !data.child('players').hasChildren()))"
      }
    }
  }
}`;

export function FirebaseSetupModal({ isOpen, onClose }: FirebaseSetupModalProps) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const consoleBase = `https://console.firebase.google.com/project/${firebaseProjectId}`;

  const handleCopyProject = async () => {
    try {
      await navigator.clipboard.writeText(firebaseProjectId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="firebase-setup-title"
    >
      <div className="max-w-2xl w-full max-h-[90vh] overflow-y-auto bg-[#0E1629] border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 id="firebase-setup-title" className="font-display text-xl font-bold text-white">
                Free-Tier Firebase Multiplayer Setup
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Spark free plan · No billing account required
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close setup guide"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mb-6 p-4 rounded-xl bg-[#131D35] border border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs text-slate-400">Provisioned Firebase Project ID</p>
            <p className="font-mono text-sm font-semibold text-cyan-300 mt-0.5">
              {firebaseProjectId}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyProject}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy ID'}
          </button>
        </div>

        <ol className="space-y-4 text-sm text-slate-300">
          <li className="p-4 rounded-xl bg-[#111829] border border-slate-800/80">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="font-semibold text-white">
                1. Enable Anonymous Sign-In
              </span>
              <a
                href={`${consoleBase}/authentication/providers`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 whitespace-nowrap"
              >
                Open Auth Console
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <p className="text-slate-400 text-xs leading-relaxed">
              In Firebase Console, open <strong className="text-slate-200">Authentication → Sign-in method</strong>, select <strong className="text-slate-200">Anonymous</strong>, toggle Enable, and click Save.
            </p>
          </li>

          <li className="p-4 rounded-xl bg-[#111829] border border-slate-800/80">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="font-semibold text-white">
                2. Create Realtime Database (Free Spark Plan)
              </span>
              <a
                href={`${consoleBase}/database`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 whitespace-nowrap"
              >
                Open Database Console
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <p className="text-slate-400 text-xs leading-relaxed">
              Open <strong className="text-slate-200">Build → Realtime Database → Create Database</strong>. Choose the <strong className="text-slate-200">United States (us-central1)</strong> region so the default URL matches <span className="font-mono text-slate-200">{rtdbDatabaseUrl}</span>, and start in <strong className="text-slate-200">Locked mode</strong>.
            </p>
          </li>

          <li className="p-4 rounded-xl bg-[#111829] border border-slate-800/80">
            <div className="font-semibold text-white mb-1.5">
              3. Publish Security Rules from database.rules.json
            </div>
            <p className="text-slate-400 text-xs leading-relaxed mb-3">
              Copy the full contents of <span className="font-mono text-slate-200">database.rules.json</span> from your project root into <strong className="text-slate-200">Realtime Database → Rules</strong> and click <strong className="text-slate-200">Publish</strong>.
            </p>
            <pre className="p-3 rounded-lg bg-[#080D1A] border border-slate-800 text-[11px] font-mono text-slate-300 overflow-x-auto">
              {SAMPLE_RULES_SNIPPET}
            </pre>
          </li>
        </ol>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
