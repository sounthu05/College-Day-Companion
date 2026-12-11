import { useState } from "react";
import { LayoutDashboard, Settings, Users } from "lucide-react";
import AppShell from "./components/AppShell";
import FirestoreAdminDataProvider from "./data/FirestoreAdminDataProvider";
import { useAdminData } from "./data/adminContext";
import useAdminTheme from "./hooks/useAdminTheme";
import AdminDashboardPage from "./pages/admin/AdminDashboardPage";
import AdminTeachersPage from "./pages/admin/AdminTeachersPage";
import AdminSettingsPage from "./pages/admin/AdminSettingsPage";
import "./styles/teacher-admin.css";

const NAVIGATION = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "teachers", label: "Teachers", icon: Users },
  { id: "settings", label: "Settings", icon: Settings },
];

const PAGES = {
  dashboard: AdminDashboardPage,
  teachers: AdminTeachersPage,
  settings: AdminSettingsPage,
};

function AdminShell({ darkMode, onToggleDark, onLogout, isLoggingOut, onChangeWorkspace }) {
  const { profile, loading, loadError } = useAdminData();
  const [page, setPage] = useState("dashboard");
  const Page = PAGES[page] || AdminDashboardPage;

  let body;
  if (loading) {
    body = (
      <section className="card page-card ta-state-card" role="status">
        <h2>Loading...</h2>
      </section>
    );
  } else if (loadError && page !== "settings") {
    body = (
      <section className="card page-card ta-state-card" role="alert">
        <h2>The teacher list is not available</h2>
        <p>
          {loadError === "permission-denied"
            ? "Firestore denied access. Check that your Admin document exists and the latest rules are published."
            : "Something went wrong while loading. Please refresh and try again."}
        </p>
      </section>
    );
  } else {
    body = (
      <Page
        onNavigate={setPage}
        darkMode={darkMode}
        onToggleDark={onToggleDark}
        onLogout={onLogout}
        isLoggingOut={isLoggingOut}
        onChangeWorkspace={onChangeWorkspace}
      />
    );
  }

  return (
    <AppShell
      modeLabel="Admin Mode"
      tagline="Manage · Authorize · Oversee"
      navigation={NAVIGATION}
      page={page}
      onNavigate={setPage}
      profile={profile}
      onProfileClick={() => setPage("settings")}
      darkMode={darkMode}
    >
      {body}
    </AppShell>
  );
}

/**
 * Admin Mode: manage the Gmail allow-list of teachers.
 *
 * props
 *   profile            { uid, name, email, photoURL } of the signed-in admin
 *   onLogout           your App.jsx handleLogout
 *   isLoggingOut       true while logout is running
 *   onChangeWorkspace  opens the workspace chooser again
 *
 * Render this ONLY for a verified admin (App.jsx does that with useAccess).
 * Every read and write is also re-checked by Firestore security rules, which
 * only accept the two accounts listed in the admins collection.
 * It has its own theme, separate from Student and Teacher.
 */
export default function AdminApp({ profile, onLogout, isLoggingOut = false, onChangeWorkspace }) {
  const [darkMode, setDarkMode] = useAdminTheme();

  return (
    <FirestoreAdminDataProvider profile={profile}>
      <AdminShell
        darkMode={darkMode}
        onToggleDark={setDarkMode}
        onLogout={onLogout}
        isLoggingOut={isLoggingOut}
        onChangeWorkspace={onChangeWorkspace}
      />
    </FirestoreAdminDataProvider>
  );
}
