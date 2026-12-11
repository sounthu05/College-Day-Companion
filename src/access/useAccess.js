import { useEffect, useRef, useState } from "react";
import { doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../services/firebase";
import { normalizeEmail, workspacesFor } from "./accessUtils";

// How long we wait for the two role lookups before offering "Retry".
const CHECK_TIMEOUT_MS = 10000;

const BLANK = { key: null, admin: null, teacher: null, error: false };

/**
 * Works out which workspaces the signed-in Google account may open.
 *
 * It only reads TWO documents that belong to the signed-in person:
 *   admins/{email}               -> Admin (which also includes Teacher)
 *   authorizedTeachers/{email}   -> Teacher
 * and keeps listening, so if an admin removes a teacher the change arrives
 * immediately. This hook only decides what to SHOW. The real protection is in
 * firestore.rules, which re-checks every request on the server.
 *
 * Returns { status, isAdmin, isTeacher, workspaces, retry }
 *   status: "signed-out" | "checking" | "ready" | "error"
 *   isTeacher is true for authorized teachers AND for admins.
 */
export default function useAccess(user) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState(BLANK);

  const uid = user?.uid ?? null;
  const email = user?.emailVerified ? normalizeEmail(user.email) : "";
  const key = uid && email ? `${uid}|${email}|${attempt}` : null;

  useEffect(() => {
    if (!key) return undefined;

    // Merge a change into the state that belongs to THIS key only.
    const patch = (changes) =>
      setState((prev) => ({ ...(prev.key === key ? prev : { ...BLANK, key }), ...changes }));

    const onError = (error) => {
      console.error("Could not check access:", error);
      // "permission-denied" on your OWN role documents means the access rules are
      // not published yet (or are wrong). That can never grant anything, so the
      // person simply gets Student Mode instead of a blocking error screen.
      if (error?.code === "permission-denied") patch({ admin: false, teacher: false, error: false });
      else patch({ error: true });
    };

    const stopAdmin = onSnapshot(
      doc(db, "admins", email),
      (snapshot) => patch({ admin: snapshot.exists(), error: false }),
      onError
    );
    const stopTeacher = onSnapshot(
      doc(db, "authorizedTeachers", email),
      (snapshot) => patch({ teacher: snapshot.exists(), error: false }),
      onError
    );

    const timer = setTimeout(() => {
      setState((prev) => {
        const unresolved = prev.key !== key || prev.admin === null || prev.teacher === null;
        return unresolved ? { ...(prev.key === key ? prev : { ...BLANK, key }), error: true } : prev;
      });
    }, CHECK_TIMEOUT_MS);

    return () => {
      clearTimeout(timer);
      stopAdmin();
      stopTeacher();
    };
  }, [key, email]);

  // ---- derive the result (nothing here is stored) ---------------------------
  const mine = state.key === key ? state : BLANK;
  let status;
  if (!uid) status = "signed-out";
  else if (!key) status = "ready"; // no verified email: Student only
  else if (mine.error) status = "error";
  else if (mine.admin !== null && mine.teacher !== null) status = "ready";
  else status = "checking";

  const isAdmin = status === "ready" && mine.admin === true;
  const isTeacher = status === "ready" && (mine.teacher === true || isAdmin);

  // ---- remember "last sign-in" for the admin dashboard ----------------------
  // Written once per login for teachers and admins. The rules force the time to
  // be the server's time and let a person write only their own profile.
  const recordedFor = useRef(null);
  useEffect(() => {
    if (!isTeacher || !uid) {
      recordedFor.current = null;
      return;
    }
    if (recordedFor.current === uid) return;
    recordedFor.current = uid;

    setDoc(
      doc(db, "teacherProfiles", uid),
      {
        uid,
        email,
        googleName: (user.displayName || "").slice(0, 120),
        photoURL: (user.photoURL || "").slice(0, 600),
        lastSignIn: serverTimestamp(),
      },
      { merge: true }
    ).catch((error) => {
      console.warn("Could not record sign-in:", error);
      recordedFor.current = null;
    });
  }, [isTeacher, uid, email, user]);

  return {
    status,
    isAdmin,
    isTeacher,
    workspaces: status === "ready" ? workspacesFor({ isAdmin, isTeacher }) : ["student"],
    retry: () => setAttempt((n) => n + 1),
  };
}
