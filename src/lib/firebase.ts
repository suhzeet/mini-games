import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInAnonymously, User } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  onSnapshotsInSync,
  Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { FirebaseSetupIssue } from '../types/game';

function pickEnv(envValue: string | undefined, fallback?: string): string {
  const trimmed = envValue?.trim();
  if (trimmed) return trimmed;
  return fallback?.trim() || '';
}

export function resolveFirestoreDbId(
  envDbId: string | undefined,
  configDbId: string | undefined
): string {
  const cleanEnv = envDbId?.trim();
  const cleanConfig = configDbId?.trim();
  if (cleanEnv && cleanEnv !== '(default)') {
    return cleanEnv;
  }
  if (cleanConfig) {
    return cleanConfig;
  }
  return cleanEnv || '';
}

const viteEnv: Record<string, string | undefined> =
  (import.meta as { env?: Record<string, string | undefined> }).env ?? {};

const resolvedProjectId = pickEnv(
  viteEnv.VITE_FIREBASE_PROJECT_ID,
  firebaseConfig.projectId
);

const resolvedFirestoreDbId = resolveFirestoreDbId(
  viteEnv.VITE_FIREBASE_FIRESTORE_DATABASE_ID,
  firebaseConfig.firestoreDatabaseId
);

const resolvedFirebaseConfig = {
  apiKey: pickEnv(viteEnv.VITE_FIREBASE_API_KEY, firebaseConfig.apiKey),
  authDomain: pickEnv(viteEnv.VITE_FIREBASE_AUTH_DOMAIN, firebaseConfig.authDomain),
  projectId: resolvedProjectId,
  storageBucket: pickEnv(
    viteEnv.VITE_FIREBASE_STORAGE_BUCKET,
    firebaseConfig.storageBucket
  ),
  messagingSenderId: pickEnv(
    viteEnv.VITE_FIREBASE_MESSAGING_SENDER_ID,
    firebaseConfig.messagingSenderId
  ),
  appId: pickEnv(viteEnv.VITE_FIREBASE_APP_ID, firebaseConfig.appId),
};

if (!resolvedFirebaseConfig.apiKey || !resolvedFirebaseConfig.projectId || !resolvedFirebaseConfig.appId) {
  throw new Error(
    'Missing required Firebase client configuration (apiKey, projectId, or appId).'
  );
}

const app = getApps().length > 0 ? getApp() : initializeApp(resolvedFirebaseConfig);

export const auth = getAuth(app);
export const db = resolvedFirestoreDbId
  ? getFirestore(app, resolvedFirestoreDbId)
  : getFirestore(app);
export const firebaseProjectId = resolvedProjectId;
export const firestoreDatabaseId = resolvedFirestoreDbId || '(default)';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined') {
  void testConnection();
}

export function timestampToMillis(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (value instanceof Timestamp) {
    return value.toMillis();
  }
  if (value && typeof value === 'object') {
    const maybeTs = value as { toMillis?: () => number; seconds?: number; nanoseconds?: number };
    if (typeof maybeTs.toMillis === 'function') {
      return maybeTs.toMillis();
    }
    if (typeof maybeTs.seconds === 'number') {
      return Math.round(maybeTs.seconds * 1000 + (maybeTs.nanoseconds ?? 0) / 1e6);
    }
  }
  return Date.now();
}

export function classifyFirebaseError(error: unknown): FirebaseSetupIssue | null {
  const raw = error instanceof Error ? `${error.name} ${error.message}` : String(error);
  const code = (error as { code?: string })?.code ?? '';

  if (
    code === 'auth/operation-not-allowed' ||
    code === 'auth/admin-restricted-operation' ||
    code === 'auth/configuration-not-found' ||
    raw.includes('operation-not-allowed') ||
    raw.includes('admin-restricted-operation') ||
    raw.includes('configuration-not-found')
  ) {
    return {
      code: 'anonymous-auth-disabled',
      title: 'Anonymous Sign-In Is Not Enabled Yet',
      message:
        'Enable Anonymous Authentication in your Firebase Console under Authentication > Sign-in method so guest players can join rooms.',
    };
  }

  if (
    code === 'permission-denied' ||
    code === 'PERMISSION_DENIED' ||
    raw.toLowerCase().includes('permission-denied') ||
    raw.toLowerCase().includes('missing or insufficient permissions')
  ) {
    return {
      code: 'permission-denied',
      title: 'Cloud Firestore Security Rules Need Attention',
      message:
        'Cloud Firestore rejected this request. Ensure the hardened firestore.rules are deployed to your AI Studio Firestore database.',
    };
  }

  if (
    code === 'not-found' ||
    raw.toLowerCase().includes('database does not exist') ||
    raw.toLowerCase().includes('cloud firestore api has not been used') ||
    raw.toLowerCase().includes('the client is offline')
  ) {
    return {
      code: 'firestore-unavailable',
      title: 'Cloud Firestore Database Unavailable',
      message:
        `Could not reach Cloud Firestore database "${firestoreDatabaseId}" in project "${firebaseProjectId}". Verify your AI Studio Firebase setup and network connection.`,
    };
  }

  return null;
}

export async function ensureAnonymousAuth(): Promise<User> {
  if (auth.currentUser) {
    return auth.currentUser;
  }

  const existingUser = await new Promise<User | null>((resolve) => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      unsubscribe();
      resolve(user);
    });
  });

  if (existingUser) {
    return existingUser;
  }

  const credential = await signInAnonymously(auth);
  return credential.user;
}

export function getServerNow(): number {
  return Date.now();
}

export function subscribeNetworkConnection(
  onStatusChange: (connected: boolean) => void
): () => void {
  if (typeof window === 'undefined') {
    onStatusChange(true);
    return () => undefined;
  }

  let online = navigator.onLine;
  onStatusChange(online);

  const handleOnline = () => {
    online = true;
    onStatusChange(true);
  };
  const handleOffline = () => {
    online = false;
    onStatusChange(false);
  };

  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);

  const unsubSync = onSnapshotsInSync(db, () => {
    if (navigator.onLine) {
      online = true;
      onStatusChange(true);
    } else {
      onStatusChange(online);
    }
  });

  return () => {
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
    unsubSync();
  };
}
