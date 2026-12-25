import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  browserSessionPersistence,
  getAuth,
  onAuthStateChanged,
  setPersistence,
  type Auth,
  type User,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

let authPersistence: Promise<void> | null = null;

function getFirebaseServices() {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim();
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim();
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim();
  const appId = import.meta.env.VITE_FIREBASE_APP_ID?.trim();

  if (!apiKey || !authDomain || !projectId || !appId) {
    throw new Error(
      'Firebase no está configurado. Añade las variables VITE_FIREBASE_* a Vercel y vuelve a desplegar.'
    );
  }

  const config = { apiKey, authDomain, projectId, appId };
  const app = getApps().length > 0 ? getApp() : initializeApp(config);
  const auth = getAuth(app);
  const db = getFirestore(app);

  if (!authPersistence) {
    authPersistence = setPersistence(auth, browserSessionPersistence);
  }

  return { auth, db, authPersistence };
}

export async function getFirebaseAuth(): Promise<Auth> {
  const { auth, authPersistence } = getFirebaseServices();
  await authPersistence;
  return auth;
}

export async function waitForFirebaseUser(auth: Auth): Promise<User | null> {
  return new Promise((resolve, reject) => {
    let unsubscribe = () => {};
    unsubscribe = onAuthStateChanged(
      auth,
      (user) => {
        unsubscribe();
        resolve(user);
      },
      (error) => {
        unsubscribe();
        reject(error);
      }
    );
  });
}

export function getFirebaseFirestore() {
  return getFirebaseServices().db;
}
