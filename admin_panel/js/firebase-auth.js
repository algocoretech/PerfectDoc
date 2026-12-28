/**
 * Firebase Authentication ESM client for Perfectdoc Admin Panel.
 * Public Web config is fetched at runtime from /api/v1/public/firebase-config.
 */
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

let authInstance = null;
let firebaseConfigured = false;
let initPromise = null;

export async function initFirebase() {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const res = await fetch("/api/v1/public/firebase-config", {
      headers: { Accept: "application/json" },
    });
    const json = await res.json();
    const cfg = json.data || {};
    firebaseConfigured = Boolean(cfg.configured && cfg.apiKey && cfg.authDomain && cfg.projectId);
    if (!firebaseConfigured) {
      return { configured: false, auth: null };
    }

    const app = getApps().length
      ? getApps()[0]
      : initializeApp({
          apiKey: cfg.apiKey,
          authDomain: cfg.authDomain,
          projectId: cfg.projectId,
          storageBucket: cfg.storageBucket || undefined,
          messagingSenderId: cfg.messagingSenderId || undefined,
          appId: cfg.appId || undefined,
        });

    authInstance = getAuth(app);
    return { configured: true, auth: authInstance };
  })();

  return initPromise;
}

export async function waitForAuthUser() {
  const { configured, auth } = await initFirebase();
  if (!configured || !auth) return { configured: false, user: null };

  return new Promise((resolve) => {
    const unsub = onAuthStateChanged(auth, (user) => {
      unsub();
      resolve({ configured: true, user });
    });
  });
}

export async function loginWithEmailPassword(email, password, rememberMe = true) {
  const { configured, auth } = await initFirebase();
  if (!configured || !auth) {
    throw new Error("Firebase Authentication is not yet configured. Please set FIREBASE_* environment variables.");
  }
  await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function logoutFirebase() {
  const { configured, auth } = await initFirebase();
  if (configured && auth) {
    await signOut(auth);
  }
}

export async function sendPasswordReset(email) {
  const { configured, auth } = await initFirebase();
  if (!configured || !auth) {
    throw new Error("Firebase Authentication is not configured.");
  }
  await sendPasswordResetEmail(auth, email);
}

export async function reauthAndUpdatePassword(currentPassword, newPassword) {
  const { configured, auth } = await initFirebase();
  if (!configured || !auth || !auth.currentUser) {
    throw new Error("No active administrator session.");
  }
  const user = auth.currentUser;
  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
  await updatePassword(user, newPassword);
}

export async function getFreshIdToken(forceRefresh = false) {
  const { configured, auth } = await initFirebase();
  if (!configured || !auth || !auth.currentUser) return null;
  return auth.currentUser.getIdToken(forceRefresh);
}
