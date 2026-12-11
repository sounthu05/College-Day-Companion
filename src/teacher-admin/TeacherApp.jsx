import { useState } from "react";
import {
  Backpack,
  Bell,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  ClipboardList,
  Home,
  Settings,
  Wallet,
} from "lucide-react";
import AppShell from "./components/AppShell";
import FirestoreTeacherDataProvider from "./data/FirestoreTeacherDataProvider";
import { useTeacherData } from "./data/teacherContext";
import useTeacherTheme from "./hooks/useTeacherTheme";
import HomePage from "./pages/teacher/HomePage";
import PlanPage from "./pages/teacher/PlanPage";
import CalendarPage from "./pages/teacher/CalendarPage";
import SubjectsPage from "./pages/teacher/SubjectsPage";
import TasksPage from "./pages/teacher/TasksPage";
import RemindersPage from "./pages/teacher/RemindersPage";
import CarryPage from "./pages/teacher/CarryPage";
import BudgetPage from "./pages/teacher/BudgetPage";
import SettingsPage from "./pages/teacher/SettingsPage";
import "./styles/teacher-admin.css";

// Home and Settings stand alone; the rest sit in two collapsible groups.
const NAVIGATION = [
  { id: "home", label: "Home", icon: Home },
  {
    label: "Plan",
    children: [
      { id: "plan", label: "Today & Tomorrow", icon: CalendarCheck },
      { id: "calendar", label: "Calendar", icon: CalendarDays },
    ],
  },
  {
    label: "Organize",
    children: [
      { id: "subjects", label: "Subjects", icon: BookOpen },
      { id: "tasks", label: "Tasks", icon: ClipboardList },
      { id: "reminders", label: "Reminders", icon: Bell },
      { id: "carry", label: "Things to Carry", icon: Backpack },
      { id: "budget", label: "Budget", icon: Wallet },
    ],
  },
  { id: "settings", label: "Settings", icon: Settings },
];

const PAGES = {
  home: HomePage,
  plan: PlanPage,
  calendar: CalendarPage,
  subjects: SubjectsPage,
  tasks: TasksPage,
  reminders: RemindersPage,
  carry: CarryPage,
  budget: BudgetPage,
  settings: SettingsPage,
};

// Lives inside the data provider so the sidebar and greeting always show the
// current (possibly edited) display name, and so loading / error states can
// read the provider.
function TeacherShell({ darkMode, onToggleDark, onLogout, isLoggingOut, onChangeWorkspace }) {
  const { profile, loading, loadError, saveError, dismissSaveError } = useTeacherData();
  const [page, setPage] = useState("home");
  const [planTab, setPlanTab] = useState("today");
  const Page = PAGES[page] || HomePage;

  function navigate(id, options) {
    if (options?.tab) setPlanTab(options.tab);
    setPage(id);
  }

  let body;
  if (loading) {
    body = (
      <section className="card page-card ta-state-card" role="status">
        <h2>Loading your Teacher data...</h2>
      </section>
    );
  } else if (loadError) {
    body = (
      <section className="card page-card ta-state-card" role="alert">
        <h2>Teacher data is not available</h2>
        <p>
          {loadError === "permission-denied"
            ? "Your Teacher access may have been removed, or the access rules are not published yet."
            : "Something went wrong while loading. Please refresh and try again."}
        </p>
        <div className="ta-form-actions" style={{ justifyContent: "center", marginTop: 16 }}>
          {onChangeWorkspace && (
            <button type="button" className="edit-btn" onClick={onChangeWorkspace}>
              Change workspace
            </button>
          )}
          <button type="button" className="add-btn" onClick={onLogout} disabled={isLoggingOut}>
            {isLoggingOut ? "Logging out..." : "Log out"}
          </button>
        </div>
      </section>
    );
  } else {
    body = (
      <>
        {saveError && (
          <div className="data-error-banner" role="alert">
            {saveError}{" "}
            <button type="button" className="text-link" onClick={dismissSaveError}>
              Dismiss
            </button>
          </div>
        )}
        <Page
          onNavigate={navigate}
          tab={planTab}
          onTabChange={setPlanTab}
          darkMode={darkMode}
          onToggleDark={onToggleDark}
          onLogout={onLogout}
          isLoggingOut={isLoggingOut}
          onChangeWorkspace={onChangeWorkspace}
        />
      </>
    );
  }

  return (
    <AppShell
      modeLabel="Teacher Mode"
      navigation={NAVIGATION}
      page={page}
      onNavigate={navigate}
      profile={profile}
      onProfileClick={() => navigate("settings")}
      darkMode={darkMode}
    >
      {body}
    </AppShell>
  );
}

/**
 * Teacher Mode. Data is stored in Firestore under teacherData/{uid}.
 *
 * props
 *   profile            { uid, name, email, photoURL } from the signed-in Google
 *                      account. `name` is the default name; the teacher can
 *                      override it in Settings.
 *   onLogout           your App.jsx handleLogout
 *   isLoggingOut       true while logout is running
 *   onChangeWorkspace  pass only for accounts with several workspaces
 *
 * Render this ONLY for a person your access check allowed (App.jsx does that).
 * The Firestore rules re-check it on the server for every read and write.
 * The theme is owned here and saved under its own key, so it never affects
 * the Student or Admin theme.
 */
export default function TeacherApp({ profile, onLogout, isLoggingOut = false, onChangeWorkspace }) {
  const [darkMode, setDarkMode] = useTeacherTheme();

  return (
    <FirestoreTeacherDataProvider profile={profile}>
      <TeacherShell
        darkMode={darkMode}
        onToggleDark={setDarkMode}
        onLogout={onLogout}
        isLoggingOut={isLoggingOut}
        onChangeWorkspace={onChangeWorkspace}
      />
    </FirestoreTeacherDataProvider>
  );
}
