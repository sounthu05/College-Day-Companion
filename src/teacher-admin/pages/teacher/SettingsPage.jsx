import { useState } from "react";
import { Check, Eraser, Moon, Pencil, Settings, Sun } from "lucide-react";
import PageHeader from "../../components/PageHeader";
import ConfirmDialog from "../../components/ConfirmDialog";
import Avatar from "../../components/Avatar";
import AccountSection from "../../components/AccountSection";
import { useToast } from "../../components/ToastContext";
import { useTeacherData } from "../../data/teacherContext";
import { MAX_NAME_LENGTH } from "../../utils/teacherStorage";

/**
 * Teacher Settings: account, display name, theme, clear Teacher data, log out.
 *
 * props (all passed by TeacherApp)
 *   darkMode / onToggleDark  Teacher theme (saved under its own key)
 *   onLogout / isLoggingOut  your existing handleLogout
 *   onChangeWorkspace        only for accounts with more than one workspace
 *
 * "Clear Teacher data" only calls actions.clearAllData(), which deletes this
 * teacher's documents under teacherData/{uid}. It never touches Student data.
 */
export default function SettingsPage({
  darkMode,
  onToggleDark,
  onLogout,
  isLoggingOut = false,
  onChangeWorkspace,
}) {
  const { profile, actions } = useTeacherData();
  const { notify } = useToast();

  const [nameEditing, setNameEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [isClearing, setIsClearing] = useState(false);

  function startNameEdit() {
    setNameDraft(profile?.name || "");
    setNameEditing(true);
  }

  function cancelNameEdit() {
    setNameDraft("");
    setNameEditing(false);
  }

  async function saveName(rawValue) {
    const name = rawValue.replace(/\s+/g, " ").trim();

    if (name.length > MAX_NAME_LENGTH) {
      notify(`Please keep your name under ${MAX_NAME_LENGTH} characters.`, "warn");
      return;
    }

    // Nothing to save when it matches what is already shown.
    if (name === profile?.name) {
      cancelNameEdit();
      return;
    }

    await actions.updateDisplayName(name);
    cancelNameEdit();
    notify(name ? "Name updated" : "Using your Google name");
  }

  async function handleClear() {
    setIsClearing(true);
    try {
      await actions.clearAllData();
      cancelNameEdit();
      notify("All Teacher data has been cleared.");
    } catch (error) {
      console.error("Clear Teacher data failed:", error);
      notify("Could not clear Teacher data. Please try again.", "warn");
    } finally {
      setIsClearing(false);
      setConfirmClearOpen(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="MAKE IT YOURS"
        title="Settings"
        subtitle="Your account and Teacher Mode preferences."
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

      <section className="card page-card">
        <h2>Your name</h2>
        <p className="field-hint">
          This is the name shown in Teacher Mode (for example in your greeting). It is saved to your
          Teacher profile, so it follows you to any device. It does not change your Google account or
          your Student Mode name.
        </p>

        {nameEditing ? (
          <form
            className="add-subject name-form"
            onSubmit={(event) => {
              event.preventDefault();
              saveName(nameDraft);
            }}
          >
            <input
              autoFocus
              value={nameDraft}
              onChange={(event) => setNameDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") cancelNameEdit();
              }}
              placeholder={profile?.googleName || "Your name"}
              aria-label="Teacher display name"
              maxLength={MAX_NAME_LENGTH}
            />
            <button className="add-btn" type="submit">
              <Check size={16} /> Save
            </button>
            <button type="button" className="delete-btn" onClick={cancelNameEdit}>
              Cancel
            </button>
            {profile?.customName && (
              <button type="button" className="delete-btn" onClick={() => saveName("")}>
                Use Google name
              </button>
            )}
          </form>
        ) : (
          <button
            type="button"
            className="name-display"
            onClick={startNameEdit}
            aria-label={`Your name is ${profile?.name}. Click to edit`}
          >
            <span className="name-display-text">{profile?.name}</span>
            <span className="name-edit-hint">
              <Pencil size={14} /> Edit
            </span>
          </button>
        )}
      </section>

      <section className="card page-card settings-list">
        <div className="setting-row">
          <div>
            {darkMode ? <Moon size={19} /> : <Sun size={19} />}
            <span>
              <strong>Dark theme</strong>
              <small>Teacher Mode only. Your Student and Admin themes are not changed.</small>
            </span>
          </div>
          <input
            type="checkbox"
            checked={darkMode}
            onChange={(event) => onToggleDark(event.target.checked)}
            aria-label="Toggle Teacher dark theme"
          />
        </div>

        <div className="setting-row">
          <div>
            <Eraser size={19} />
            <span>
              <strong>Clear Teacher data</strong>
              <small>Delete everything saved in Teacher Mode for this account</small>
            </span>
          </div>
          <button type="button" className="delete-btn" onClick={() => setConfirmClearOpen(true)}>
            Clear
          </button>
        </div>
      </section>

      <AccountSection
        profile={profile}
        onLogout={onLogout}
        isLoggingOut={isLoggingOut}
        onChangeWorkspace={onChangeWorkspace}
      />

      {confirmClearOpen && (
        <ConfirmDialog
          title="Clear all Teacher data?"
          message="This permanently deletes everything saved in Teacher Mode for this account: subjects, weekly classes, tasks, things to carry, the preparation checklist, reminders, expenses, calendar events, the budget limit and your saved Teacher display name. Your Teacher theme setting is kept. Your Student Mode data, other teachers' data and your Google account are not touched. This cannot be undone."
          confirmLabel={isClearing ? "Clearing..." : "Yes, clear Teacher data"}
          onConfirm={handleClear}
          onCancel={() => !isClearing && setConfirmClearOpen(false)}
        />
      )}
    </>
  );
}
