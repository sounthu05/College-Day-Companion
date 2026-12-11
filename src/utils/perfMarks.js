// Tiny helper that drops named markers on the browser's performance timeline, so
// the real start-up steps can be read off in DevTools > Performance ("Timings"
// row) or with:
//   performance.getEntriesByType("mark").map(m => [m.name, Math.round(m.startTime)])
// It only records a time. It never changes what the app does, and it never throws.
export function markOnce(name) {
  try {
    if (performance.getEntriesByName(name, "mark").length === 0) performance.mark(name);
  } catch {
    // performance.mark is not available: nothing to record.
  }
}
