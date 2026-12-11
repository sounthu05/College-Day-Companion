import { Moon, Settings, Sun } from "lucide-react";
import PageHeader from "../../components/PageHeader";
import Avatar from "../../components/Avatar";
import AccountSection from "../../components/AccountSection";
import { useAdminData } from "../../data/adminContext";

/**
 * Admin Settings: account details, its own theme, and Log out.
 * props (passed by AdminApp): darkMode, onToggleDark, onLogout, isLoggingOut,
 * onChangeWorkspace (admins always have several workspaces).
 */
export default function AdminSettingsPage({
  darkMode,
  onToggleDark,
  onLogout,
  isLoggingOut = false,
  onChangeWorkspace,
}) {
  const { profile } = useAdminData();

  return (
    <>
      <PageHeader
        eyebrow="MAKE IT YOURS"
        title="Settings"
        subtitle="Your account and Admin Mode preferences."
        icon={Settings}
      />

      <section className="card page-card profile-settings">
        <div className="large-avatar" aria-hidden="true">
          <Avatar key={profile?.photoURL || ""} src={profile?.photoURL} name={profile?.name} iconSize={32} />
        </div>
        <div>
          <h2>{profile?.name}</h2>
          <p>{profile?.email || ""}</p>
        </div>
      </section>

      <section className="card page-card settings-list">
        <div className="setting-row">
          <div>
            {darkMode ? <Moon size={19} /> : <Sun size={19} />}
            <span>
              <strong>Dark theme</strong>
              <small>Admin Mode only. Your Student and Teacher themes are not changed.</small>
            </span>
          </div>
          <input
            type="checkbox"
            checked={darkMode}
            onChange={(event) => onToggleDark(event.target.checked)}
            aria-label="Toggle Admin dark theme"
          />
        </div>
      </section>

      <AccountSection
        profile={profile}
        onLogout={onLogout}
        isLoggingOut={isLoggingOut}
        onChangeWorkspace={onChangeWorkspace}
      />
    </>
  );
}
