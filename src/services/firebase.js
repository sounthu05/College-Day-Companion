import { GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
// App and Auth are created in authInit.js (see the note there). They are
// re-exported here so every other file keeps importing them from "./firebase".
import { app, auth, browserPopupRedirectResolver } from "./authInit";

export { app, auth, browserPopupRedirectResolver };
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: "select_account",
});
export const db = getFirestore(app);
