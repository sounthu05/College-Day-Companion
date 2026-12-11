import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  serverTimestamp,
  setDoc,
  writeBatch,
} from "firebase/firestore";
import { db } from "./firebase";

// Firestore layout (everything lives under the signed-in user's UID):
//
//   users/{uid}/appData/subjects   { items: [{ id, name, type, time }] }
//   users/{uid}/appData/tasks      { items: [{ id, name, done, due }] }   <- Tasks page AND Home checklist
//   users/{uid}/appData/carry      { items: [{ id, name, done }] }
//   users/{uid}/appData/timetable  { items: [{ id, day, subject, time }] }
//   users/{uid}/appData/budget     { budget: number, spent: number }  (spent = running total)
//   users/{uid}/appData/events    { items: [{ id, title, type, date, time, subjectId }] }  (Student Calendar)
//   users/{uid}/appData/profile    { displayName: string }            (custom username, app-only)
//   users/{uid}/appData/meta       { migratedLocalStorage: true, ... }
//   users/{uid}/reminders/{id}     { title, dateTime: "YYYY-MM-DDTHH:mm", createdAt, updatedAt }
//   users/{uid}/expenses/{id}      { amount, description, date: "YYYY-MM-DD", createdAt }
//   users/{uid}/devices/{token}    push-notification devices

export const LIST_DOCS = ["subjects", "tasks", "carry", "timetable", "events"];
export const APP_DOCS = [...LIST_DOCS, "budget", "profile"];

export const appDoc = (uid, name) => doc(db, "users", uid, "appData", name);
export const remindersCollection = (uid) =>
  collection(db, "users", uid, "reminders");
export const expensesCollection = (uid) =>
  collection(db, "users", uid, "expenses");

// localStorage keys used by the old version of the app (user data only).
// "cdc-dark-mode" is a per-device UI preference and intentionally stays local.
const LEGACY_KEYS = ["cdc-carry", "cdc-checklist", "cdc-budget", "cdc-spent"];

// Names of the old demo checklist rows, so we do not import them as real tasks.
const DEMO_CHECKLIST_NAMES = [
  "packed",
  "assignment completed",
  "seminar preparation",
];

function readLegacy(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? undefined : JSON.parse(raw);
  } catch {
    return undefined;
  }
}

// True when this browser still holds data from the very old localStorage version.
export function hasLegacyLocalData() {
  try {
    return LEGACY_KEYS.some((key) => localStorage.getItem(key) !== null);
  } catch {
    return false;
  }
}

export function clearLegacyStorage() {
  LEGACY_KEYS.forEach((key) => {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore (private mode etc.)
    }
  });
}

export function makeId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const cleanList = (value) =>
  Array.isArray(value)
    ? value.filter((item) => item && typeof item === "object")
    : [];

/**
 * One-time, per-account import of the old localStorage data.
 *
 * - Runs only if this account has no `meta` doc yet (so it never runs twice for
 *   the same account and can never overwrite newer Firestore data).
 * - Only fills documents that do not exist in Firestore yet.
 * - localStorage is cleared only after the Firestore write succeeded.
 * - If `meta` already exists the legacy keys are left alone, because on a
 *   shared browser they may still belong to a different, not-yet-migrated account.
 */
export async function migrateLegacyData(uid) {
  const metaRef = appDoc(uid, "meta");
  const meta = await getDoc(metaRef);
  if (meta.exists()) return;

  const legacyCarry = readLegacy("cdc-carry");
  const legacyChecklist = readLegacy("cdc-checklist");
  const legacyBudget = readLegacy("cdc-budget");
  const legacySpent = readLegacy("cdc-spent");

  const batch = writeBatch(db);

  if (Array.isArray(legacyCarry)) {
    const carrySnap = await getDoc(appDoc(uid, "carry"));
    if (!carrySnap.exists()) {
      batch.set(appDoc(uid, "carry"), { items: cleanList(legacyCarry) });
    }
  }

  if (Array.isArray(legacyChecklist)) {
    const extra = cleanList(legacyChecklist).filter(
      (item) =>
        typeof item.name === "string" &&
        !DEMO_CHECKLIST_NAMES.includes(item.name.trim().toLowerCase())
    );

    if (extra.length > 0) {
      const tasksSnap = await getDoc(appDoc(uid, "tasks"));
      const existing = tasksSnap.exists() ? cleanList(tasksSnap.data().items) : [];
      const known = new Set(existing.map((task) => String(task.name).toLowerCase()));
      const additions = extra
        .filter((item) => !known.has(item.name.trim().toLowerCase()))
        .map((item) => ({
          id: makeId(),
          name: item.name,
          done: Boolean(item.done),
          due: "Today",
        }));

      if (additions.length > 0) {
        batch.set(appDoc(uid, "tasks"), { items: [...existing, ...additions] });
      }
    }
  }

  if (typeof legacyBudget === "number" || typeof legacySpent === "number") {
    const budgetSnap = await getDoc(appDoc(uid, "budget"));
    if (!budgetSnap.exists()) {
      batch.set(appDoc(uid, "budget"), {
        budget: Number(legacyBudget) || 0,
        spent: Number(legacySpent) || 0,
      });
    }
  }

  batch.set(metaRef, {
    migratedLocalStorage: true,
    migratedAt: serverTimestamp(),
  });

  await batch.commit();
  clearLegacyStorage();
}

/**
 * Deletes only this user's application data. The Auth account is untouched and
 * the `meta` doc is kept so old localStorage data can never be re-imported.
 */
export async function clearAllUserData(uid) {
  const [reminderDocs, expenseDocs] = await Promise.all([
    getDocs(remindersCollection(uid)),
    getDocs(expensesCollection(uid)),
  ]);

  const refs = [
    ...APP_DOCS.map((name) => appDoc(uid, name)),
    ...reminderDocs.docs.map((snapshot) => snapshot.ref),
    ...expenseDocs.docs.map((snapshot) => snapshot.ref),
  ];

  // A batch holds at most 500 operations.
  for (let start = 0; start < refs.length; start += 400) {
    const batch = writeBatch(db);
    refs.slice(start, start + 400).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }

  await setDoc(
    appDoc(uid, "meta"),
    { migratedLocalStorage: true, clearedAt: serverTimestamp() },
    { merge: true }
  );
  clearLegacyStorage();
}

// Rounds to 2 decimals so sums like 0.1 + 0.2 never show as 0.30000000000000004.
export const money = (value) => Math.round((Number(value) || 0) * 100) / 100;

/**
 * Adds one expense transaction AND bumps the running total in appData/budget in a
 * single atomic batch, so the history and the "spent" figure can never disagree.
 * `increment` is applied by the server, so it is safe even if the total changed
 * on another device. The budget limit field is never touched (merge).
 */
export async function addExpenseTransaction(uid, { amount, description, date }) {
  const batch = writeBatch(db);
  const expenseRef = doc(expensesCollection(uid)); // auto id

  batch.set(expenseRef, {
    amount: money(amount),
    description,
    date,
    createdAt: serverTimestamp(),
  });
  batch.set(appDoc(uid, "budget"), { spent: increment(money(amount)) }, { merge: true });

  await batch.commit();
}

/** Deletes one transaction and subtracts it from the running total, atomically. */
export async function deleteExpenseTransaction(uid, expenseId, amount) {
  const batch = writeBatch(db);

  batch.delete(doc(expensesCollection(uid), expenseId));
  batch.set(appDoc(uid, "budget"), { spent: increment(-money(amount)) }, { merge: true });

  await batch.commit();
}

/** Saves only the custom display name. Never touches Firebase Auth. */
export async function saveDisplayName(uid, displayName) {
  await setDoc(
    appDoc(uid, "profile"),
    { displayName, updatedAt: serverTimestamp() },
    { merge: true }
  );
}

export function friendlyError(error, fallback) {
  const code = error?.code || "";
  if (code === "permission-denied") {
    return "Firestore denied access. Please check your Firestore security rules.";
  }
  if (code === "unavailable") {
    return "You appear to be offline. Changes will sync when you reconnect.";
  }
  return fallback;
}
