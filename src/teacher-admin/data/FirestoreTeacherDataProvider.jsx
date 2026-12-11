import { useEffect, useRef, useState } from "react";
import { onSnapshot, serverTimestamp, setDoc, writeBatch } from "firebase/firestore";
import { db } from "../../services/firebase";
import { TeacherDataContext } from "./teacherContext";
import { makeId } from "../utils/id";
import { MAX_NAME_LENGTH } from "../utils/teacherStorage";
import {
  ALL_DOC_NAMES,
  asList,
  clean,
  cleanName,
  pruneDayMap,
  teacherCollection,
  teacherDoc,
} from "./teacherStore";

const EMPTY = { uid: null, data: {}, ready: false, error: "" };

/**
 * Teacher data stored in Firestore under teacherData/{uid}/appData/*.
 *
 * - One live listener; the screen updates instantly, even for your own writes.
 * - Writes are not awaited for the server, so the app stays quick (and works
 *   offline). If the server rejects a write, `saveError` explains it.
 * - It never touches Student data (users/{uid}/...).
 * - Pages see the SAME value shape as the old mock provider.
 */
export default function FirestoreTeacherDataProvider({ children, profile }) {
  const uid = profile?.uid || null;
  const [snap, setSnap] = useState(EMPTY);
  const [saveError, setSaveError] = useState("");

  // Latest known documents, so rapid clicks always build on the newest list.
  const latest = useRef({});

  useEffect(() => {
    latest.current = {};
    if (!uid) return undefined;

    const stop = onSnapshot(
      teacherCollection(uid),
      (snapshot) => {
        const data = {};
        snapshot.forEach((document) => {
          data[document.id] = document.data();
        });
        latest.current = data;
        setSnap({ uid, data, ready: true, error: "" });
      },
      (error) => {
        latest.current = {};
        setSnap({ uid, data: {}, ready: true, error: error?.code || "error" });
      }
    );
    return stop;
  }, [uid]);

  const current = snap.uid === uid ? snap : EMPTY;
  const list = (name) => asList(current.data[name]);

  // ------------------------------------------------------------- writing ----
  function reportError(error) {
    console.error("Teacher data save failed:", error);
    setSaveError(
      error?.code === "permission-denied"
        ? "Saving was denied. Your Teacher access may have been removed."
        : "Could not save your last change. Please check your connection and try again."
    );
  }

  function writeDoc(name, payload) {
    if (!uid) return Promise.resolve();
    latest.current = { ...latest.current, [name]: payload };
    return setDoc(teacherDoc(uid, name), { ...clean(payload), updatedAt: serverTimestamp() }).catch(
      reportError
    );
  }

  const saveList = (name, items) => writeDoc(name, { items });
  const readList = (name) => asList(latest.current[name]);
  const mutate = (name, change) => saveList(name, change(readList(name)));

  // Saves several lists at once so they can never disagree with each other.
  function saveManyLists(changes) {
    if (!uid) return Promise.resolve();
    const batch = writeBatch(db);
    const next = { ...latest.current };
    Object.entries(changes).forEach(([name, items]) => {
      next[name] = { items };
      batch.set(teacherDoc(uid, name), { ...clean({ items }), updatedAt: serverTimestamp() });
    });
    latest.current = next;
    return batch.commit().catch(reportError);
  }

  function addTo(name, fields) {
    const row = { id: makeId(), ...fields };
    mutate(name, (items) => [...items, row]);
    return row;
  }
  const updateIn = (name, id, changes) =>
    mutate(name, (items) => items.map((item) => (item.id === id ? { ...item, ...changes } : item)));
  const removeFrom = (name, id) => mutate(name, (items) => items.filter((item) => item.id !== id));
  const toggleIn = (name, id) =>
    mutate(name, (items) =>
      items.map((item) => (item.id === id ? { ...item, done: !item.done } : item))
    );

  function flipDay(field, key) {
    const progress = latest.current.progress || {};
    const next = {
      taught: pruneDayMap(progress.taught),
      prepared: pruneDayMap(progress.prepared),
    };
    if (next[field][key]) delete next[field][key];
    else next[field][key] = true;
    return writeDoc("progress", next);
  }

  const mapSubject = (id, change) =>
    mutate("subjects", (items) => items.map((s) => (s.id === id ? change(s) : s)));

  const actions = {
    // subjects (+ their syllabus units)
    addSubject: async (fields) => addTo("subjects", { units: [], ...fields }),
    updateSubject: async (id, changes) => updateIn("subjects", id, changes),
    deleteSubject: async (id) => {
      saveManyLists({
        subjects: readList("subjects").filter((s) => s.id !== id),
        timetable: readList("timetable").filter((entry) => entry.subjectId !== id),
        tasks: readList("tasks").map((t) => (t.subjectId === id ? { ...t, subjectId: "" } : t)),
        events: readList("events").map((e) => (e.subjectId === id ? { ...e, subjectId: "" } : e)),
      });
    },
    addUnit: async (subjectId, title) =>
      mapSubject(subjectId, (s) => ({
        ...s,
        units: [...(s.units || []), { id: makeId(), title, done: false }],
      })),
    toggleUnit: async (subjectId, unitId) =>
      mapSubject(subjectId, (s) => ({
        ...s,
        units: (s.units || []).map((u) => (u.id === unitId ? { ...u, done: !u.done } : u)),
      })),
    deleteUnit: async (subjectId, unitId) =>
      mapSubject(subjectId, (s) => ({
        ...s,
        units: (s.units || []).filter((u) => u.id !== unitId),
      })),

    // weekly classes (timetable)
    addClass: async (fields) => addTo("timetable", { topic: "", materials: [], ...fields }),
    deleteClass: async (id) => removeFrom("timetable", id),

    // tasks
    addTask: async (fields) => addTo("tasks", { done: false, ...fields }),
    updateTask: async (id, changes) => updateIn("tasks", id, changes),
    deleteTask: async (id) => removeFrom("tasks", id),
    toggleTask: async (id) => toggleIn("tasks", id),

    // things to carry
    addCarryItem: async (fields) => addTo("carry", { done: false, ...fields }),
    updateCarryItem: async (id, changes) => updateIn("carry", id, changes),
    deleteCarryItem: async (id) => removeFrom("carry", id),
    toggleCarryItem: async (id) => toggleIn("carry", id),
    resetCarryItems: async () =>
      mutate("carry", (items) => items.map((item) => ({ ...item, done: false }))),

    // plan: taught / prepared ticks and the preparation checklist
    toggleTaught: async (classKey) => flipDay("taught", classKey),
    toggleLessonPrepared: async (classKey) => flipDay("prepared", classKey),
    addPrepItem: async (title) => addTo("prepItems", { title, done: false }),
    deletePrepItem: async (id) => removeFrom("prepItems", id),
    togglePrepItem: async (id) => toggleIn("prepItems", id),

    // reminders (in-app only)
    addReminder: async (fields) => addTo("reminderList", { done: false, ...fields }),
    updateReminder: async (id, changes) => updateIn("reminderList", id, changes),
    deleteReminder: async (id) => removeFrom("reminderList", id),
    toggleReminder: async (id) => toggleIn("reminderList", id),

    // budget
    addExpense: async (fields) => addTo("expenses", fields),
    deleteExpense: async (id) => removeFrom("expenses", id),
    setBudgetLimit: async (value) => writeDoc("budget", { limit: Number(value) || 0 }),

    // calendar events (also holds teaching activities such as tests and vivas)
    addEvent: async (fields) => addTo("events", fields),
    deleteEvent: async (id) => removeFrom("events", id),

    // settings -----------------------------------------------------------
    // Saves the display name in this teacher's own profile document.
    // Empty = use the Google name. Returns the name that was saved.
    updateDisplayName: async (rawName) => {
      const name = cleanName(rawName, MAX_NAME_LENGTH);
      await writeDoc("profile", { displayName: name });
      return name;
    },

    // Deletes ONLY this teacher's documents under teacherData/{uid}. It never
    // touches Student data (users/{uid}), another teacher, or the theme.
    clearAllData: async () => {
      if (!uid) return;
      const batch = writeBatch(db);
      ALL_DOC_NAMES.forEach((name) => batch.delete(teacherDoc(uid, name)));
      await batch.commit();
      latest.current = {};
    },
  };

  const customName = cleanName(current.data.profile?.displayName, MAX_NAME_LENGTH);
  const progress = current.data.progress || {};
  const value = {
    // The sidebar and greeting read the name from here, so an edited name shows
    // everywhere. `googleName` is what is used when no custom name is saved.
    profile: { ...profile, name: customName || profile?.name, googleName: profile?.name, customName },
    subjects: list("subjects"),
    timetable: list("timetable"),
    tasks: list("tasks"),
    carry: list("carry"),
    prepItems: list("prepItems"),
    reminders: list("reminderList"),
    expenses: list("expenses"),
    events: list("events"),
    budgetLimit: Number(current.data.budget?.limit) || 0,
    taught: progress.taught || {},
    prepared: progress.prepared || {},
    loading: !current.ready,
    loadError: current.error,
    saveError,
    dismissSaveError: () => setSaveError(""),
    actions,
  };

  return <TeacherDataContext.Provider value={value}>{children}</TeacherDataContext.Provider>;
}
