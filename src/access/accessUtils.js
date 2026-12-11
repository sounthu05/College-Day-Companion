// Small helpers for roles and workspaces. No React, no Firebase.

// Same rule as firestore.rules: lower-case, trimmed.
export const normalizeEmail = (value) => String(value || "").trim().toLowerCase();

// Letters, digits, dot, dash and underscore only. "+tags" are refused because a
// Google sign-in token never contains one, so such an entry could never match.
const EMAIL_PATTERN = /^[a-z0-9._-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/;

/**
 * Checks an email typed by an admin.
 * Returns { ok: true, email } or { ok: false, message }.
 */
export function validateTeacherEmail(raw) {
  const email = normalizeEmail(raw);
  if (!email) return { ok: false, message: "Please enter a Gmail address." };
  if (email.includes("+")) {
    return {
      ok: false,
      message: "Addresses with a + tag cannot be used. Enter the main Gmail address.",
    };
  }
  if (!EMAIL_PATTERN.test(email) || email.length > 120) {
    return { ok: false, message: "Please enter a valid email address." };
  }
  return { ok: true, email };
}

// Text for the workspace chooser.
export const WORKSPACE_LABELS = {
  student: { title: "Student", note: "Subjects, tasks, reminders and budget for your studies." },
  teacher: { title: "Teacher", note: "Plan classes, prepare lessons and organise your teaching." },
  admin: { title: "Admin", note: "Manage which teachers can use Teacher Mode." },
};

// Which workspaces an account may open, in display order.
export function workspacesFor({ isAdmin, isTeacher }) {
  const list = ["student"];
  if (isTeacher || isAdmin) list.push("teacher");
  if (isAdmin) list.push("admin");
  return list;
}

/**
 * Decides which workspace to show.
 *   allowed  workspaces this account may open (from useAccess)
 *   picked   what the person chose, or null
 * - Someone who only has Student goes straight to "student".
 * - A choice that is no longer allowed (for example Teacher access was removed
 *   during the session) is ignored, so the person is asked again.
 * Returns an id, or null meaning "show the chooser".
 */
export function resolveWorkspace(allowed, picked) {
  if (allowed.length <= 1) return "student";
  return picked && allowed.includes(picked) ? picked : null;
}
