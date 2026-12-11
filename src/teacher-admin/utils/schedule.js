import { toISO, weekdayIndex } from "./dates";

// Weekly timetable entries -> the concrete classes that happen on one date.
// `key` is unique per class per day, so "taught" / "prepared" ticks never leak
// from one week to the next.
export function classesForDate(timetable, subjects, date) {
  const iso = toISO(date);
  const weekday = weekdayIndex(date);

  return timetable
    .filter((entry) => entry.weekday === weekday)
    .sort((a, b) => a.start.localeCompare(b.start))
    .map((entry) => ({
      ...entry,
      key: `${iso}:${entry.id}`,
      iso,
      subject: subjects.find((subject) => subject.id === entry.subjectId) || null,
    }));
}

// A weekly class may have no topic yet: fall back to the subject name.
export const lessonTitle = (entry) => entry.topic || entry.subject?.name || "Class";

export const subjectName = (subjects, id) =>
  subjects.find((subject) => subject.id === id)?.name || "General";

export function subjectProgress(subject) {
  const total = subject.units.length;
  const done = subject.units.filter((unit) => unit.done).length;
  return { done, total, percent: total ? Math.round((done / total) * 100) : 0 };
}
