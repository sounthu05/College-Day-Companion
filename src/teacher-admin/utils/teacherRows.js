// Turns the two Firestore lists the Admin screens read into one tidy list.
//   authorizedTeachers/{email}  -> who is allowed (managed by admins)
//   teacherProfiles/{uid}       -> Google name, photo and last sign-in (written by each teacher)
// Pure functions, no React / Firebase, so they are easy to test.

// "Active" = signed in within this many days.
export const ACTIVE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

// Firestore Timestamp (or null) -> ISO string (or null)
export function toIso(value) {
  const date = typeof value?.toDate === "function" ? value.toDate() : null;
  return date && !Number.isNaN(date.getTime()) ? date.toISOString() : null;
}

/**
 * @param authorized  [{ id: email, email, name, addedAt, addedBy }]
 * @param profiles    [{ email, googleName, photoURL, lastSignIn }]
 * @param nowMs       current time in milliseconds
 */
export function buildTeacherRows(authorized, profiles, nowMs) {
  const byEmail = new Map();
  profiles.forEach((profile) => {
    const email = String(profile.email || "").toLowerCase();
    if (!email) return;
    // If a person somehow has two profile docs, keep the most recent sign-in.
    const previous = byEmail.get(email);
    if (!previous || (toIso(profile.lastSignIn) || "") > (toIso(previous.lastSignIn) || "")) {
      byEmail.set(email, profile);
    }
  });

  return authorized
    .map((entry) => {
      const email = String(entry.email || entry.id).toLowerCase();
      const profile = byEmail.get(email);
      const lastSignIn = toIso(profile?.lastSignIn);
      const active = lastSignIn ? nowMs - new Date(lastSignIn).getTime() <= ACTIVE_DAYS * DAY_MS : false;

      return {
        id: email,
        email,
        label: String(entry.name || ""),
        name: String(profile?.googleName || entry.name || ""),
        photoURL: String(profile?.photoURL || ""),
        addedAt: toIso(entry.addedAt),
        addedBy: String(entry.addedBy || ""),
        lastSignIn,
        signedInEver: Boolean(lastSignIn),
        active,
      };
    })
    .sort((a, b) => (b.addedAt || "").localeCompare(a.addedAt || "") || a.email.localeCompare(b.email));
}

export function summarizeTeachers(rows) {
  const active = rows.filter((row) => row.active).length;
  return {
    total: rows.length,
    active,
    inactive: rows.length - active,
    neverSignedIn: rows.filter((row) => !row.signedInEver).length,
  };
}
