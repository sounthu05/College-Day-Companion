import { useEffect, useState } from "react";
import { collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../../services/firebase";
import { AdminDataContext } from "./adminContext";
import useNow from "../hooks/useNow";
import { normalizeEmail } from "../../access/accessUtils";
import { buildTeacherRows, summarizeTeachers } from "../utils/teacherRows";

/**
 * Admin data from Firestore (real data, no mock records).
 *
 *   authorizedTeachers/{email}  the allow-list this screen edits
 *   teacherProfiles/{uid}       Google name, photo, last sign-in (read only here)
 *
 * The Firestore rules only let the two admin accounts read the list or change
 * it. This component does not check that itself: it must only be rendered for
 * a verified admin, and the server refuses everyone else anyway.
 */
export default function FirestoreAdminDataProvider({ children, profile }) {
  const [authorized, setAuthorized] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [loaded, setLoaded] = useState({ authorized: false, profiles: false });
  const [loadError, setLoadError] = useState("");
  const now = useNow();

  useEffect(() => {
    const fail = (error) => setLoadError(error?.code || "error");
    const read = (snapshot) =>
      snapshot.docs.map((document) => ({
        id: document.id,
        ...document.data({ serverTimestamps: "estimate" }),
      }));

    const stopAuthorized = onSnapshot(
      collection(db, "authorizedTeachers"),
      (snapshot) => {
        setAuthorized(read(snapshot));
        setLoaded((old) => ({ ...old, authorized: true }));
      },
      fail
    );
    const stopProfiles = onSnapshot(
      collection(db, "teacherProfiles"),
      (snapshot) => {
        setProfiles(read(snapshot));
        setLoaded((old) => ({ ...old, profiles: true }));
      },
      fail
    );

    return () => {
      stopAuthorized();
      stopProfiles();
    };
  }, []);

  const adminEmail = normalizeEmail(profile?.email);

  const actions = {
    // Adds the Gmail to the allow-list. Teacher access starts immediately.
    addTeacher: async ({ email, label }) => {
      const clean = normalizeEmail(email);
      await setDoc(doc(db, "authorizedTeachers", clean), {
        email: clean,
        name: String(label || "").trim().slice(0, 60),
        addedAt: serverTimestamp(),
        addedBy: adminEmail,
      });
    },
    // Removing the document revokes Teacher access immediately. The teacher's
    // saved data is NOT deleted; it simply stays locked.
    removeTeacher: async (email) => {
      await deleteDoc(doc(db, "authorizedTeachers", normalizeEmail(email)));
    },
  };

  const teachers = buildTeacherRows(authorized, profiles, now.getTime());
  const value = {
    profile,
    teachers,
    summary: summarizeTeachers(teachers),
    loading: !loadError && !(loaded.authorized && loaded.profiles),
    loadError,
    actions,
  };

  return <AdminDataContext.Provider value={value}>{children}</AdminDataContext.Provider>;
}
