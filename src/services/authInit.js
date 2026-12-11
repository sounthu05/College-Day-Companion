// Firebase App + Auth start-up, kept in its OWN small module on purpose.
//
// main.jsx imports this file FIRST. Browsers run JavaScript modules in import
// order, so this module (and the little bit of Firebase it needs) runs before the
// large React, Firestore and App code is evaluated. Auth's first job is a network
// request ("is the saved sign-in still valid?"). Starting it first means that
// request travels while the rest of the app code is still being evaluated, instead
// of waiting until all of it has finished. Nothing else changes: the same app, the
// same Auth instance, the same sign-in behaviour.
import { initializeApp } from "firebase/app";
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  getAuth,
  indexedDBLocalPersistence,
  initializeAuth,
} from "firebase/auth";

// For Firebase JS SDK v7.20.0 and later, measurementId is optional;
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

// `app` is exported so push.js can create the Messaging instance lazily
// (Messaging only works in browsers that support push, so it is not created here).
export const app = initializeApp(firebaseConfig);

// Same persistence order as getAuth() uses. The difference: we do NOT hand the
// popup resolver to Auth at start-up. On phones that made Firebase open a hidden
// google/firebaseapp iframe on every page load (third-party cookies, slower
// first load). The resolver is passed to signInWithPopup() instead, so the
// iframe is only created when the person actually taps "Sign in".
function createAuth() {
  try {
    return initializeAuth(app, {
      persistence: [
        indexedDBLocalPersistence,
        browserLocalPersistence,
        browserSessionPersistence,
      ],
    });
  } catch {
    // Already initialised (e.g. after a hot reload in development).
    return getAuth(app);
  }
}

export const auth = createAuth();
export { browserPopupRedirectResolver };
