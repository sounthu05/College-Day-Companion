// Date helpers + event types for the Student Calendar. Plain functions, no React.
// (Same logic as the Teacher Calendar's helpers, kept as a separate copy so the
// Student and Teacher code never depend on each other.)

const pad = (n) => String(n).padStart(2, "0");

// One reusable Intl formatter per options object (toLocaleDateString builds a new
// one on every call, which is slow when the month grid labels 42 days per render).
const formatterCache = new Map();
function formatWith(date, options) {
  const key = JSON.stringify(options);
  let formatter = formatterCache.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-IN", options);
    formatterCache.set(key, formatter);
  }
  return formatter.format(date);
}

export const WEEKDAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const WEEKDAYS_LONG = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

// Same list as the Teacher Calendar.
export const EVENT_TYPES = {
  event: { label: "Event", tone: "primary" },
  meeting: { label: "Meeting", tone: "amber" },
  exam: { label: "Exam", tone: "rose" },
  deadline: { label: "Deadline", tone: "pink" },
  holiday: { label: "Holiday", tone: "green" },
  test: { label: "Test", tone: "rose" },
  assignment: { label: "Assignment", tone: "amber" },
  viva: { label: "Viva", tone: "pink" },
  guest: { label: "Guest lecture", tone: "green" },
};

export const toISO = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export function parseISO(value) {
  if (!value || typeof value !== "string") return null;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return null;
  const date = new Date(year, month - 1, day);
  return Number.isNaN(date.getTime()) ? null : date;
}

export const addDays = (date, amount) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount);

// Monday = 0 ... Sunday = 6
export const weekdayIndex = (date) => (date.getDay() + 6) % 7;

export function formatTime(value) {
  if (!value) return "";
  const [hours, minutes] = value.split(":").map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return value;
  const suffix = hours >= 12 ? "PM" : "AM";
  return `${hours % 12 || 12}:${pad(minutes)} ${suffix}`;
}

export function formatDate(iso, options = { day: "numeric", month: "short", year: "numeric" }) {
  const date = parseISO(iso);
  return date ? formatWith(date, options) : "";
}

export function formatLongDate(date) {
  return formatWith(date, {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// Monday-first grid of whole weeks for a month (includes neighbouring days).
export function monthGrid(year, monthIndex) {
  const first = new Date(year, monthIndex, 1);
  const offset = weekdayIndex(first);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const total = Math.ceil((offset + daysInMonth) / 7) * 7;

  return Array.from({ length: total }, (_, index) => {
    const date = new Date(year, monthIndex, 1 - offset + index);
    return {
      date,
      iso: toISO(date),
      day: date.getDate(),
      inMonth: date.getMonth() === monthIndex,
    };
  });
}

// The 7 dates (Monday first) of the week that contains `date`.
export function weekDates(date) {
  const start = addDays(date, -weekdayIndex(date));
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

// Student timetable entries look like { id, day: "Monday", subject: "Maths", time: "09:00" }.
// This turns them into the classes that happen on one date, in the same shape the
// Teacher Calendar uses (key, start, subject.name, classGroup, room).
export function classesForDate(timetable, date) {
  const iso = toISO(date);
  const dayName = WEEKDAYS_LONG[weekdayIndex(date)];

  return timetable
    .filter((entry) => entry.day === dayName)
    .sort((a, b) => String(a.time).localeCompare(String(b.time)))
    .map((entry) => ({
      ...entry,
      key: `${iso}:${entry.id}`,
      iso,
      start: entry.time,
      subject: { name: entry.subject },
      classGroup: "",
      room: "",
    }));
}

// Student reminders store one "YYYY-MM-DDTHH:mm" string in `dateTime`.
export function reminderDate(reminder) {
  return String(reminder?.dateTime || "").split("T")[0];
}

export function reminderTime(reminder) {
  return (String(reminder?.dateTime || "").split("T")[1] || "").slice(0, 5);
}
