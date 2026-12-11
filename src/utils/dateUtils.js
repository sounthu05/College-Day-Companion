// Date helpers for reminders.
//
// Reminders are stored as a plain local "YYYY-MM-DDTHH:mm" string (the same
// format <input type="datetime-local"> produced before), so existing reminders
// keep working. We never go through toISOString()/UTC, which is what causes
// off-by-one-day timezone bugs.

export const pad = (n) => String(n).padStart(2, "0");

// Date.toLocaleDateString()/toLocaleString() build a brand-new Intl.DateTimeFormat
// on EVERY call, which is slow (especially on phones) when a list shows dozens of
// dates and the screen re-renders often. A formatter built once and reused gives
// the identical text, so we keep one per locale + options.
const formatterCache = new Map();
export function cachedFormatter(locale, options) {
  const key = `${locale}|${JSON.stringify(options)}`;
  let formatter = formatterCache.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, options);
    formatterCache.set(key, formatter);
  }
  return formatter;
}

const DATE_OPTIONS = { weekday: "short", day: "numeric", month: "short", year: "numeric" };
const DATE_TIME_OPTIONS = { dateStyle: "medium", timeStyle: "short" };

export function toDateString(year, monthIndex, day) {
  return `${year}-${pad(monthIndex + 1)}-${pad(day)}`;
}

export function todayDateString() {
  const now = new Date();
  return toDateString(now.getFullYear(), now.getMonth(), now.getDate());
}

// "YYYY-MM-DD" -> { year, monthIndex, day } or null
export function parseDateString(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || "");
  if (!match) return null;
  return {
    year: Number(match[1]),
    monthIndex: Number(match[2]) - 1,
    day: Number(match[3]),
  };
}

// "YYYY-MM-DDTHH:mm" -> { date: "YYYY-MM-DD", time: "HH:mm" }
export function splitDateTime(value) {
  const [date = "", time = ""] = String(value || "").split("T");
  return { date, time: time.slice(0, 5) || "09:00" };
}

export function joinDateTime(date, time) {
  return `${date}T${time || "00:00"}`;
}

// Parses the stored string as LOCAL time. Returns null if invalid.
export function parseLocalDateTime(value) {
  const { date, time } = splitDateTime(value);
  const parts = parseDateString(date);
  if (!parts) return null;
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  return new Date(parts.year, parts.monthIndex, parts.day, hours, minutes);
}

export function formatDate(dateString) {
  const parts = parseDateString(dateString);
  if (!parts) return "";
  return cachedFormatter("en-IN", DATE_OPTIONS).format(
    new Date(parts.year, parts.monthIndex, parts.day)
  );
}

export function formatReminderDateTime(value, options) {
  const date = parseLocalDateTime(value);
  if (!date) return "";
  return cachedFormatter("en-IN", options || DATE_TIME_OPTIONS).format(date);
}

// "13:05" -> "1:05 PM"
export function formatTime(value) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value || "");
  if (!match) return value || "";
  const hours = Number(match[1]);
  const suffix = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${match[2]} ${suffix}`;
}

// Greeting for the user's LOCAL time.
//   05:00-11:59 morning | 12:00-16:59 afternoon | 17:00-20:59 evening | 21:00-04:59 night
export function getGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  if (hour >= 17 && hour < 21) return "Good evening";
  return "Good night";
}

// Calendar grid for the month that contains `date`, Monday first.
//
// Returns whole weeks (4-6 rows of 7 cells). Days before the 1st and after the
// last day come from the neighbouring months and have `inMonth: false`.
// Everything is calculated with the real Date object, so month lengths, leap
// years and the weekday of the 1st are always right (no fixed 31 / offset).
export function getMonthGrid(date = new Date()) {
  const year = date.getFullYear();
  const monthIndex = date.getMonth();

  // getDay(): Sunday = 0 ... Saturday = 6  ->  Monday-first: Monday = 0 ... Sunday = 6
  const leading = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const rows = Math.ceil((leading + daysInMonth) / 7);

  const cells = [];
  for (let index = 0; index < rows * 7; index += 1) {
    // Day 1 sits at position `leading`; Date() rolls over months by itself.
    const cell = new Date(year, monthIndex, index - leading + 1);
    cells.push({
      key: toDateString(cell.getFullYear(), cell.getMonth(), cell.getDate()),
      day: cell.getDate(),
      weekday: index % 7, // 0 = Monday
      inMonth: cell.getMonth() === monthIndex,
      isToday:
        cell.getFullYear() === date.getFullYear() &&
        cell.getMonth() === date.getMonth() &&
        cell.getDate() === date.getDate(),
    });
  }
  return cells;
}
