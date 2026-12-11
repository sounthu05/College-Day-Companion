import { deleteDoc, doc, serverTimestamp, setDoc } from "firebase/firestore";
import { app, db } from "./firebase";

// firebase/messaging is only needed when push is switched on/off or checked, so
// it is loaded on demand instead of being part of the first download.
const loadMessaging = () => import("firebase/messaging");

// Web Push key pair from Firebase Console > Project settings > Cloud Messaging
// > Web configuration. Put it in .env as VITE_FIREBASE_VAPID_KEY.
const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY;
const BASE = import.meta.env.BASE_URL || "/";
const SW_URL = `${BASE}firebase-messaging-sw.js`;

// Per-device UI preference: "this browser had push enabled for this account".
// The real delivery list is Firestore: users/{uid}/devices/{token}.
const flagKey = (uid) => `cdc-push-${uid}`;

export class PushError extends Error {
  constructor(code, message) {
    super(message || code);
    this.code = code;
  }
}

export function hasBasicPushSupport() {
  return (
    typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window
  );
}

export async function isPushSupported() {
  if (!hasBasicPushSupport()) return false;
  try {
    const { isSupported } = await loadMessaging();
    return await isSupported();
  } catch {
    return false;
  }
}

export function permissionState() {
  return hasBasicPushSupport() ? Notification.permission : "unsupported";
}

export function wasPushEnabled(uid) {
  try {
    return localStorage.getItem(flagKey(uid)) === "true";
  } catch {
    return false;
  }
}

function setFlag(uid, value) {
  try {
    if (value) localStorage.setItem(flagKey(uid), "true");
    else localStorage.removeItem(flagKey(uid));
  } catch {
    // ignore (private mode)
  }
}

async function getRegistration() {
  await navigator.serviceWorker.register(SW_URL, { scope: BASE });
  return navigator.serviceWorker.ready;
}

async function fetchToken() {
  if (!VAPID_KEY) {
    throw new PushError(
      "not-configured",
      "Missing VITE_FIREBASE_VAPID_KEY. See the setup notes."
    );
  }
  const { getMessaging, getToken } = await loadMessaging();
  const registration = await getRegistration();
  const token = await getToken(getMessaging(app), {
    vapidKey: VAPID_KEY,
    serviceWorkerRegistration: registration,
  });
  if (!token) throw new PushError("no-token", "No push token was returned.");
  return token;
}

/**
 * Turns push on for THIS device. With `prompt: true` it may show the browser
 * permission dialog (must be called from a click). With `prompt: false` it only
 * works if permission was already granted (used to silently restore on login).
 */
export async function enablePush(uid, { prompt }) {
  if (!(await isPushSupported())) throw new PushError("unsupported");

  if (Notification.permission === "default" && prompt) {
    await Notification.requestPermission();
  }
  if (Notification.permission === "denied") throw new PushError("denied");
  if (Notification.permission !== "granted") throw new PushError("dismissed");

  const token = await fetchToken();

  // Doc id = token, so the same browser can never be registered twice.
  await setDoc(
    doc(db, "users", uid, "devices", token),
    {
      token,
      platform: /Android/i.test(navigator.userAgent) ? "android" : "web",
      userAgent: navigator.userAgent.slice(0, 200),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  setFlag(uid, true);
  return token;
}

/**
 * Removes THIS device from the account so it stops receiving pushes.
 * `forget: true` (user switched the setting off) also clears the saved
 * preference. `forget: false` (logout) keeps it, so signing in again on the
 * same device restores push automatically.
 */
export async function disablePush(uid, { forget }) {
  if (forget) setFlag(uid, false);
  if (!hasBasicPushSupport() || Notification.permission !== "granted") return;

  try {
    const { deleteToken, getMessaging, getToken } = await loadMessaging();
    const messaging = getMessaging(app);
    const registration = await navigator.serviceWorker.getRegistration(BASE);
    if (!registration) return;

    // getToken returns the cached token without prompting once permission is granted.
    const token = await getToken(messaging, {
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration: registration,
    });

    if (token) {
      await deleteDoc(doc(db, "users", uid, "devices", token));
    }
    await deleteToken(messaging);
  } catch (error) {
    console.error("Could not fully unregister this device:", error);
    throw error;
  }
}
