import { ArrowLeftRight, LogOut } from "lucide-react";
import { useToast } from "./ToastContext";

/**
 * The "Account" card used by Teacher and Admin Settings.
 * Shows the Google account details and the separate Log out action
 * (the same pattern as the Student Profile page).
 *
 * props
 *   profile            { googleName, name, email }
 *   onLogout           your App.jsx handleLogout
 *   isLoggingOut       true while logout is running
 *   onChangeWorkspace  only passed for accounts that have more than one
 *                      workspace; when missing, no button is shown.
 */
export default function AccountSection({ profile, onLogout, isLoggingOut = false, onChangeWorkspace }) {
  const { notify } = useToast();

  function handleLogout() {
    if (!onLogout) {
      notify("Log out is not connected.", "warn");
      return;
    }
    onLogout();
  }

  return (
    <section className="card page-card">
      <h2>Account</h2>
      <dl className="ta-detail-list">
        <dt>Google name</dt>
        <dd>{profile?.googleName || profile?.name || "—"}</dd>
        <dt>Gmail</dt>
        <dd>{profile?.email || "—"}</dd>
        <dt>Sign-in</dt>
        <dd>Signed in with Google</dd>
      </dl>

      <div className="ta-form-actions">
        {onChangeWorkspace && (
          <button type="button" className="edit-btn" onClick={onChangeWorkspace}>
            <ArrowLeftRight size={15} style={{ marginRight: 6 }} /> Change workspace
          </button>
        )}
        <button type="button" className="add-btn" onClick={handleLogout} disabled={isLoggingOut}>
          <LogOut size={16} /> {isLoggingOut ? "Logging out..." : "Log out"}
        </button>
      </div>
    </section>
  );
}
