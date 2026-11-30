import { useState } from 'react';
import { Check, Copy, ExternalLink, ShieldCheck, X } from 'lucide-react';
import { firebaseProjectId, firestoreDatabaseId } from '../lib/firebase';

interface FirebaseSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SAMPLE_RULES_SNIPPET = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if false;
    }
    match /rooms/{roomCode} {
      allow get: if request.auth != null
        && (resource == null
          || request.auth.uid in resource.data.memberUids
          || resource.data.status == 'waiting');
      allow list: if false;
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
                AI Studio Cloud Firestore & Auth Setup
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Starter Tier · Cloud Firestore & Anonymous Auth · No billing account required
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
          <div className="space-y-1">
            <div>
              <p className="text-xs text-slate-400">Connected Firebase Project ID</p>
              <p className="font-mono text-sm font-semibold text-cyan-300 mt-0.5">
                {firebaseProjectId}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Managed Cloud Firestore Database ID</p>
              <p className="font-mono text-xs font-medium text-slate-200 mt-0.5">
                {firestoreDatabaseId}
              </p>
            </div>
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
              In Firebase Console, open <strong className="text-slate-200">Authentication → Sign-in method</strong>, ensure <strong className="text-slate-200">Anonymous</strong> is enabled so guest players can create and join rooms without registering.
            </p>
          </li>

          <li className="p-4 rounded-xl bg-[#111829] border border-slate-800/80">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="font-semibold text-white">
                2. Connected Managed Cloud Firestore Database
              </span>
              <a
                href={`${consoleBase}/firestore/databases`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 whitespace-nowrap"
              >
                Open Firestore Console
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <p className="text-slate-400 text-xs leading-relaxed">
              This app connects directly to your Google AI Studio managed Firestore database <span className="font-mono text-slate-200">{firestoreDatabaseId}</span> configured in <span className="font-mono text-slate-200">firebase-applet-config.json</span>.
            </p>
          </li>

          <li className="p-4 rounded-xl bg-[#111829] border border-slate-800/80">
            <div className="font-semibold text-white mb-1.5">
              3. Deploy Hardened Firestore Security Rules
            </div>
            <p className="text-slate-400 text-xs leading-relaxed mb-3">
              Security rules in <span className="font-mono text-slate-200">firestore.rules</span> enforce room membership, turn locks, write-once RPS/Quiz submissions, and strict schema validation.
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
