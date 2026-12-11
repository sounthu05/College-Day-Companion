import { BookOpen, GraduationCap, LayoutDashboard, LogOut } from "lucide-react";
import { WORKSPACE_LABELS } from "./accessUtils";

const ICONS = { student: GraduationCap, teacher: BookOpen, admin: LayoutDashboard };

/**
 * Shown after login to people who may open more than one workspace.
 * Reuses the login screen styles from App.css. Normal students never see it.
 *
 * props: workspaces ["student", "teacher", "admin"?], name, email,
 *        onChoose(id), onLogout, isLoggingOut
 */
export default function WorkspaceChooser({ workspaces, name, email, onChoose, onLogout, isLoggingOut }) {
  return (
    <div className="login-screen">
      <div className="login-card">
        <div className="login-logo">
          <GraduationCap size={32} />
        </div>

        <h1>Choose a workspace</h1>
        <p>
          Signed in as <strong>{name || email}</strong>
          {name && email ? <> ({email})</> : null}
        </p>

        {workspaces.map((id) => {
          const Icon = ICONS[id] || GraduationCap;
          const label = WORKSPACE_LABELS[id];
          return (
            <button
              key={id}
              type="button"
              className="google-login-btn"
              style={{ flexDirection: "column", gap: 2, marginTop: 10 }}
              onClick={() => onChoose(id)}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 600 }}>
                <Icon size={18} /> {label.title}
              </span>
              <small style={{ fontWeight: 400, opacity: 0.75 }}>{label.note}</small>
            </button>
          );
        })}

        <button
          type="button"
          className="text-link"
          style={{ marginTop: 16 }}
          onClick={onLogout}
          disabled={isLoggingOut}
        >
          <LogOut size={14} style={{ verticalAlign: "-2px", marginRight: 6 }} />
          {isLoggingOut ? "Logging out..." : "Log out"}
        </button>
      </div>
    </div>
  );
}
