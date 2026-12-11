// Device-local storage for Teacher and Admin UI preferences ONLY (theme).
//
// Every key starts with "cdc-teacher-" or "cdc-admin-" so it can never collide
// with Student Mode keys (for example "cdc-dark-mode"). No data is stored here:
// all Teacher data lives in Firestore. All reads/writes are wrapped in
// try/catch because localStorage can be blocked (private mode, storage full).

export const MAX_NAME_LENGTH = 40;
export const TEACHER_THEME_KEY = "cdc-teacher-dark-mode";
export const ADMIN_THEME_KEY = "cdc-admin-dark-mode";

export function readStored(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStored(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ignore: the setting simply will not be remembered
  }
}

export function removeStored(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore
  }
}
