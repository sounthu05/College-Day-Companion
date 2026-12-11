// Small date helpers used only by the Teacher / Admin prototype.
// All dates are handled in the user's local time. "ISO" below means the plain
// "YYYY-MM-DD" string (the same format your student DatePicker uses).

const pad = (n) => String(n).padStart(2, "0");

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

// ISO string for "today + n days".
export const isoPlus = (amount, from = new Date()) => toISO(addDays(from, amount));

// Monday = 0 ... Sunday = 6
export const weekdayIndex = (date) => (date.getDay() + 6) % 7;

export const timeOf = (date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;

export function formatTime(value) {
  if (!value) return "";
  const [hours, minutes] = value.split(":").map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return value;
  const suffix = hours >= 12 ? "PM" : "AM";
  return `${hours % 12 || 12}:${pad(minutes)} ${suffix}`;
}

export function formatDate(iso, options = { day: "numeric", month: "short", year: "numeric" }) {
  const date = parseISO(iso);
  return date ? date.toLocaleDateString("en-IN", options) : "";
}

export function formatLongDate(date) {
  return date.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function getGreeting(date) {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function durationLabel(start, end) {
  const toMinutes = (value) => {
    const [h, m] = value.split(":").map(Number);
    return h * 60 + m;
  };
  const total = toMinutes(end) - toMinutes(start);
  if (!Number.isFinite(total) || total <= 0) return "";
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (hours && minutes) return `${hours} hr ${minutes} min`;
  if (hours) return `${hours} hr`;
  return `${minutes} min`;
}

export function daysBetween(fromIso, toIso) {
  const from = parseISO(fromIso);
  const to = parseISO(toIso);
  if (!from || !to) return 0;
  return Math.round((to - from) / 86400000);
}

// "Today", "Tomorrow", "Yesterday" or a short date like "4 Dec".
export function relativeDay(iso, todayIso) {
  const diff = daysBetween(todayIso, iso);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  return formatDate(iso, { day: "numeric", month: "short" });
}

// Monday-first grid of dates for a month (whole weeks, includes the
// neighbouring months' days so the grid is always a clean rectangle).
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
