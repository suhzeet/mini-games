import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInAnonymously, User } from 'firebase/auth';
import { getDatabase, onValue, ref } from 'firebase/database';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { FirebaseSetupIssue } from '../types/game';

const resolvedDatabaseURL =
  (firebaseConfig as { databaseURL?: string }).databaseURL ||
  import.meta.env.VITE_FIREBASE_DATABASE_URL ||
  `https://${firebaseConfig.projectId}-default-rtdb.firebaseio.com`;

const app = initializeApp({
  ...firebaseConfig,
  databaseURL: resolvedDatabaseURL,
});

export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const rtdb = getDatabase(app, resolvedDatabaseURL);
export const firebaseProjectId = firebaseConfig.projectId;
export const rtdbDatabaseUrl = resolvedDatabaseURL;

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

void testConnection();

export function classifyFirebaseError(error: unknown): FirebaseSetupIssue | null {
  const raw = error instanceof Error ? `${error.name} ${error.message}` : String(error);
  const code = (error as { code?: string })?.code ?? '';

  if (
    code === 'auth/operation-not-allowed' ||
    code === 'auth/admin-restricted-operation' ||
    raw.includes('operation-not-allowed') ||
    raw.includes('admin-restricted-operation')
  ) {
    return {
      code: 'anonymous-auth-disabled',
      title: 'Anonymous Sign-In Is Not Enabled Yet',
      message:
        'Enable Anonymous Authentication in your Firebase Console under Authentication > Sign-in method so guest players can join rooms.',
    };
  }

  if (
    code === 'PERMISSION_DENIED' ||
    raw.toLowerCase().includes('permission_denied') ||
    raw.toLowerCase().includes('permission denied')
  ) {
    return {
      code: 'permission-denied',
      title: 'Realtime Database Rules Need Attention',
      message:
        'Firebase Realtime Database rejected this request. Apply the provided database.rules.json rules in your Firebase Console.',
    };
  }

  if (
    raw.toLowerCase().includes('firebase fatal error') ||
    raw.toLowerCase().includes('invalid firebase url') ||
    raw.toLowerCase().includes('database does not exist')
  ) {
    return {
      code: 'rtdb-unavailable',
      title: 'Realtime Database Not Provisioned',
      message:
        'Create a free-tier Firebase Realtime Database in the Firebase Console for this project before testing multiplayer rooms.',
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

export function subscribeRtdbConnection(onStatusChange: (connected: boolean) => void): () => void {
  const connectedRef = ref(rtdb, '.info/connected');
  return onValue(
    connectedRef,
    (snapshot) => {
      onStatusChange(snapshot.val() === true);
    },
    () => {
      onStatusChange(false);
    }
  );
}
