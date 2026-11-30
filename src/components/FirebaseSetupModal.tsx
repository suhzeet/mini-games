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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="firebase-setup-title"
    >
      <div className="max-w-2xl w-full max-h-[90vh] overflow-y-auto bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-8 shadow-xl">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] text-[#6366F1] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 id="firebase-setup-title" className="font-display text-xl font-bold text-[#171717]">
                PlayWithSuz Cloud Firestore &amp; Auth Setup
              </h2>
              <p className="text-xs text-[#737373] mt-0.5">
                Starter Tier · Cloud Firestore &amp; Anonymous Auth
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close setup guide"
            className="p-2 rounded-lg text-[#737373] hover:text-[#171717] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mb-6 p-4 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div>
              <p className="text-xs text-[#737373]">Connected Firebase Project ID</p>
              <p className="font-mono text-sm font-semibold text-[#4F46E5] mt-0.5">
                {firebaseProjectId}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#737373]">Managed Cloud Firestore Database ID</p>
              <p className="font-mono text-xs font-medium text-[#171717] mt-0.5">
                {firestoreDatabaseId}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCopyProject}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E5E7EB] hover:border-[#6366F1]/50 text-xs font-medium text-[#171717] transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy ID'}
          </button>
        </div>

        <ol className="space-y-3 text-sm text-[#737373]">
          <li className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB]">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="font-semibold text-[#171717]">
                1. Enable Anonymous Sign-In
              </span>
              <a
                href={`${consoleBase}/authentication/providers`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#6366F1] hover:text-[#4F46E5] whitespace-nowrap"
              >
                Open Auth Console
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <p className="text-[#737373] text-xs leading-relaxed">
              In Firebase Console, open <strong className="text-[#171717]">Authentication → Sign-in method</strong> and ensure <strong className="text-[#171717]">Anonymous</strong> is enabled so guest players can create and join rooms.
            </p>
          </li>

          <li className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB]">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="font-semibold text-[#171717]">
                2. Connected Managed Cloud Firestore Database
              </span>
              <a
                href={`${consoleBase}/firestore/databases`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#6366F1] hover:text-[#4F46E5] whitespace-nowrap"
              >
                Open Firestore Console
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <p className="text-[#737373] text-xs leading-relaxed">
              Connected to managed Firestore database <span className="font-mono text-[#171717]">{firestoreDatabaseId}</span> configured in <span className="font-mono text-[#171717]">firebase-applet-config.json</span>.
            </p>
          </li>

          <li className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB]">
            <div className="font-semibold text-[#171717] mb-1.5">
              3. Firestore Security Rules
            </div>
            <p className="text-[#737373] text-xs leading-relaxed mb-3">
              Rules in <span className="font-mono text-[#171717]">firestore.rules</span> enforce room membership, turn validation, write-once submissions, and schema safety.
            </p>
            <pre className="p-3 rounded-lg bg-white border border-[#E5E7EB] text-[11px] font-mono text-[#171717] overflow-x-auto">
              {SAMPLE_RULES_SNIPPET}
            </pre>
          </li>
        </ol>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
