import { createContext, useContext } from "react";

// Admin pages read their data through this hook.
// Value shape (see FirestoreAdminDataProvider.jsx):
//   { profile, teachers, summary, loading, loadError, actions }
//
//   teachers: [{ id, email, label, name, photoURL, addedAt, addedBy,
//                lastSignIn, signedInEver, active }]
//   summary:  { total, active, inactive, neverSignedIn }
//   actions:  addTeacher({ email, label }), removeTeacher(email)
//             (both return a promise and throw if the server refuses)
export const AdminDataContext = createContext(null);

export function useAdminData() {
  const value = useContext(AdminDataContext);
  if (!value) {
    throw new Error("useAdminData must be used inside an Admin data provider.");
  }
  return value;
}
