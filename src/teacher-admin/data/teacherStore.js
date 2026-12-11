// Firestore layout and helpers for Teacher Mode. No React in here.
//
//   teacherData/{uid}/appData/subjects      { items: [...] }
//   teacherData/{uid}/appData/timetable     { items: [...] }   weekly classes
//   teacherData/{uid}/appData/tasks         { items: [...] }
//   teacherData/{uid}/appData/carry         { items: [...] }
//   teacherData/{uid}/appData/prepItems     { items: [...] }
//   teacherData/{uid}/appData/events        { items: [...] }   calendar events + teaching activities
//   teacherData/{uid}/appData/expenses      { items: [...] }
//   teacherData/{uid}/appData/reminderList  { items: [...] }   (never a collection called "reminders")
//   teacherData/{uid}/appData/budget        { limit }
//   teacherData/{uid}/appData/progress      { taught: {}, prepared: {} }
//   teacherData/{uid}/appData/profile       { displayName }
//
// Everything is scoped to the teacher's own UID. Student data (users/{uid}/...)
// is never read or written from Teacher Mode.
import { collection, doc } from "firebase/firestore";
import { db } from "../../services/firebase";
import { isoPlus } from "../utils/dates";

export const LIST_NAMES = [
  "subjects",
  "timetable",
  "tasks",
  "carry",
  "prepItems",
  "events",
  "expenses",
  "reminderList",
];

export const ALL_DOC_NAMES = [...LIST_NAMES, "budget", "progress", "profile"];

export const teacherCollection = (uid) => collection(db, "teacherData", uid, "appData");
export const teacherDoc = (uid, name) => doc(db, "teacherData", uid, "appData", name);

// Firestore rejects `undefined`, so strip it before saving.
export const clean = (value) => JSON.parse(JSON.stringify(value));

export const asList = (docData) => (Array.isArray(docData?.items) ? docData.items : []);

export function cleanName(raw, maxLength) {
  return String(raw || "").replace(/\s+/g, " ").trim().slice(0, maxLength);
}

// "taught" / "prepared" ticks are keyed "YYYY-MM-DD:classId". Keep roughly the
// last 90 days so the document never grows forever.
export function pruneDayMap(map, now = new Date()) {
  const cutoff = isoPlus(-90, now);
  const kept = {};
  Object.entries(map || {}).forEach(([key, value]) => {
    if (value && key.slice(0, 10) >= cutoff) kept[key] = true;
  });
  return kept;
}
