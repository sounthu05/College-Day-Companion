import { Suspense, lazy, useEffect, useRef, useState } from "react";

import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from "firebase/auth";

import { auth, browserPopupRedirectResolver, googleProvider } from "./services/firebase";

import {
  addDoc,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from "firebase/firestore";

import {
  Home,
  BookOpen,
  ClipboardList,
  CalendarDays,
  Wallet,
  Settings,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Bell,
  Plus,
  Trash2,
  Clock,
  Backpack,
  Sun,
  UserRound,
  Moon,
  Eraser,
  Pencil,
  Check,
  Menu,
  X,
} from "lucide-react";

import DatePicker from "./components/DatePicker";
import { budgetStats } from "./utils/budgetMath";
import {
  disablePush,
  enablePush,
  isPushSupported,
  permissionState,
  wasPushEnabled,
} from "./services/push";
import {
  cachedFormatter,
  formatDate,
  formatReminderDateTime,
  formatTime,
  getGreeting,
  joinDateTime,
  parseLocalDateTime,
  splitDateTime,
  todayDateString,
} from "./utils/dateUtils";
import {
  addExpenseTransaction,
  APP_DOCS,
  appDoc,
  clearAllUserData,
  deleteExpenseTransaction,
  expensesCollection,
  friendlyError,
  hasLegacyLocalData,
  makeId,
  migrateLegacyData,
  money,
  remindersCollection,
  saveDisplayName,
} from "./services/userData";

import "./styles/App.css";

import { markOnce } from "./utils/perfMarks";
import useAccess from "./access/useAccess";
import WorkspaceChooser from "./access/WorkspaceChooser";
import { resolveWorkspace } from "./access/accessUtils";

// Teacher and Admin screens (and the Student Calendar) are loaded only when they
// are opened, so Student Mode and the login page download less JavaScript.
const TeacherApp = lazy(() => import("./teacher-admin/TeacherApp"));
const AdminApp = lazy(() => import("./teacher-admin/AdminApp"));
const loadStudentCalendar = () => import("./student-calendar/StudentCalendar");
const StudentCalendar = lazy(loadStudentCalendar);
// Start downloading the Calendar screen as soon as the pointer is over its menu
// item, so it is usually ready by the time it is clicked. Nothing loads before that.
const prefetchCalendar = () => {
  loadStudentCalendar().catch(() => {});
};

const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

// Must match the phone breakpoint in App.css (section 9).
const MOBILE_QUERY = "(max-width: 650px)";

const EMPTY_DATA = {
  subjects: [],
  tasks: [],
  carry: [],
  timetable: [],
  events: [],
  budget: { budget: 0, spent: 0 },
  profile: { displayName: "" },
  reminders: [],
  expenses: [],
};

// `uid` says whose data this is. `ready` flips to true only after every
// Firestore listener for that uid delivered its first snapshot.
const EMPTY_STORE = { uid: null, ready: false, failed: false, ...EMPTY_DATA };

function App() {
  // ---------------------------------------------------------------- auth ----
  // Which workspace the person picked (null = not picked yet). Only people with
  // more than one workspace are ever asked; see the access gate further down.
  const [appMode, setAppMode] = useState(null);
  const [accessSkipped, setAccessSkipped] = useState(false);
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [photoError, setPhotoError] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // ------------------------------------------------------------------ ui ----
  const [page, setPage] = useState("Home");
  const [collapsed, setCollapsed] = useState(false);
  // Phones: is the slide-in navigation drawer open?
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== "undefined" && window.matchMedia(MOBILE_QUERY).matches
  );
  const menuButtonRef = useRef(null);
  const closeButtonRef = useRef(null);
  const [notice, setNotice] = useState("");
  const [noticeTone, setNoticeTone] = useState("success"); // success | warn | reminder
  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem("cdc-dark-mode") === "true"
  );
  // The existing "Notifications" setting. OFF by default; it only turns on after
  // the user switches it on AND the browser grants permission (per device).
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushSupport, setPushSupport] = useState("checking"); // checking | yes | no
  const [pushPermission, setPushPermission] = useState(permissionState());
  const [editing, setEditing] = useState(null); // { list, id, value }
  const [budgetDraft, setBudgetDraft] = useState("");
  const [nameDraft, setNameDraft] = useState("");
  const [nameEditing, setNameEditing] = useState(false);
  // Current time, refreshed every minute, so the greeting follows the clock.
  const [clock, setClock] = useState(() => new Date());
  const [expenseDescription, setExpenseDescription] = useState("");
  const [expenseDate, setExpenseDate] = useState(() => todayDateString());
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [isClearing, setIsClearing] = useState(false);

  // ---------------------------------------------------------- form inputs ----
  const [newSubject, setNewSubject] = useState("");
  const [newTask, setNewTask] = useState("");
  const [newChecklist, setNewChecklist] = useState("");
  const [newCarry, setNewCarry] = useState("");
  const [expense, setExpense] = useState("");

  const [ttDay, setTtDay] = useState("Monday");
  const [ttSubject, setTtSubject] = useState("");
  const [ttTime, setTtTime] = useState("09:00");
  const [editingTimetableId, setEditingTimetableId] = useState(null);

  const [reminderTitle, setReminderTitle] = useState("");
  const [reminderDate, setReminderDate] = useState("");
  const [reminderTime, setReminderTime] = useState("09:00");
  const [editingReminderId, setEditingReminderId] = useState(null);

  // ------------------------------------------------- per-user Firestore data
  const [store, setStore] = useState(EMPTY_STORE);
  const storeRef = useRef(EMPTY_STORE);
  const stopListenersRef = useRef(() => {});
  const lastUidRef = useRef(null);
  const firedRef = useRef(new Set()); // reminders already announced in-app on this device
  const backfilledRef = useRef(new Set()); // reminders we already added fireAt to

  function commit(next) {
    storeRef.current = next;
    setStore(next);
  }

  // Never show another account's data: if the store belongs to a different uid
  // (e.g. for one render while switching accounts) we render an empty one.
  const view = user && store.uid === user.uid ? store : EMPTY_STORE;
  const { subjects, tasks, carry, timetable, events, reminders, expenses } = view;
  // money() rounds to 2 decimals so totals never show floating-point noise.
  const stats = budgetStats({
    budget: view.budget.budget,
    spent: view.budget.spent,
    expenses,
  });
  const budget = stats.limit;
  const spent = stats.total;
  const dataReady = view.ready;

  // The custom username (Settings) wins; otherwise the Google name; never edits Auth.
  const customName = view.profile.displayName;
  const userName = customName || user?.displayName || "Student";

  // Failures / validation messages are shown a little longer than successes.
  const WARN_PATTERN =
    /unable|denied|offline|failed|could not|loading|already|enter |please|over your budget|blocked|not supported|not configured|not granted/i;

  function showNotice(message, tone) {
    setNoticeTone(tone || (WARN_PATTERN.test(message) ? "warn" : "success"));
    setNotice(message);
    setNoticeKey((key) => key + 1);
  }

  // Ordinary success toasts vanish by themselves after ~1.8s (warnings 3.5s,
  // reminder alerts 10s). Re-showing the same text restarts the timer.
  const [noticeKey, setNoticeKey] = useState(0);
  useEffect(() => {
    if (!notice) return undefined;
    const ms = noticeTone === "success" ? 1800 : noticeTone === "reminder" ? 10000 : 3500;
    const timer = setTimeout(() => setNotice(""), ms);
    return () => clearTimeout(timer);
  }, [notice, noticeTone, noticeKey]);

  function resetFormState() {
    setEditing(null);
    setBudgetDraft("");
    setNameDraft("");
    setNameEditing(false);
    setExpenseDescription("");
    setExpenseDate(todayDateString());
    setPage("Home");
    setNotice("");
    setNewSubject("");
    setNewTask("");
    setNewChecklist("");
    setNewCarry("");
    setExpense("");
    setTtDay("Monday");
    setTtSubject("");
    setTtTime("09:00");
    setEditingTimetableId(null);
    setReminderTitle("");
    setReminderDate("");
    setReminderTime("09:00");
    setEditingReminderId(null);
    setConfirmClearOpen(false);
    setPhotoError(false);
    setMobileNavOpen(false);
    setAppMode(null); // the next person starts with no workspace picked
    setAccessSkipped(false);
  }

  // One single auth listener for the whole app lifetime.
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      const nextUid = currentUser?.uid ?? null;
      if (lastUidRef.current !== nextUid) {
        lastUidRef.current = nextUid;
        resetFormState(); // new account (or logout): start from Home, clean forms
      }
      setUser(currentUser);
      setAuthLoading(false);
    });

    return unsubscribe;
  }, []);

  // One effect owns every per-user listener. It re-runs only when the uid
  // changes, and its cleanup unsubscribes everything for the previous uid.
  const uid = user?.uid ?? null;

  // Reads only the person's OWN admins/ and authorizedTeachers/ documents.
  const access = useAccess(user);

  // Uses the same rule as the screen below (resolveWorkspace), so if a teacher's
  // access is removed mid-session they fall back to Student Mode AND their
  // Student data starts loading again.
  const currentWorkspace = resolveWorkspace(
    access.status === "ready" ? access.workspaces : ["student"],
    appMode
  );
  // The Student data listeners, push check and push restore below are only needed
  // while the Student workspace is (or may be) in use. Once someone is inside
  // Teacher or Admin they are skipped, so those workspaces don't also download
  // Student data. A Student (or someone still choosing) never waits for anything.
  const studentActive =
    uid !== null && currentWorkspace !== "teacher" && currentWorkspace !== "admin";

  // Timeline markers (read-only; they only record times, see utils/perfMarks.js).
  useEffect(() => {
    markOnce("cdc:app-mounted");
  }, []);
  useEffect(() => {
    if (!authLoading) markOnce("cdc:auth-resolved");
  }, [authLoading]);
  useEffect(() => {
    if (access.status === "ready") markOnce("cdc:access-ready");
  }, [access.status]);
  useEffect(() => {
    if (dataReady) markOnce("cdc:student-data-ready");
  }, [dataReady]);

  useEffect(() => {
   if (!uid || !studentActive) {
  // eslint-disable-next-line react-hooks/set-state-in-effect
  commit(EMPTY_STORE);
  return undefined;
}

    let cancelled = false;
    const unsubscribers = [];
    const stop = () => {
      cancelled = true;
      unsubscribers.splice(0).forEach((unsubscribe) => unsubscribe());
    };
    stopListenersRef.current = stop;

    commit({ ...EMPTY_STORE, uid });

    const patch = (changes) => {
      if (cancelled || storeRef.current.uid !== uid) return;
      commit({ ...storeRef.current, ...changes });
    };

    (async () => {
      // The old-data import starts a Firestore read of its own. Almost everyone
      // has no old local data, and for them the import has nothing to bring in,
      // so the real data listeners must not wait for it. Only a browser that
      // still holds old data waits, so the import finishes before the screen loads.
      const migration = migrateLegacyData(uid).catch((error) => {
        console.error("Local data migration error:", error);
        if (!cancelled) {
          showNotice(
            friendlyError(error, "Could not import your old local data. It was kept on this device.")
          );
        }
      });
      if (hasLegacyLocalData()) await migration;
      if (cancelled) return;

      const pending = new Set([...APP_DOCS, "reminders", "expenses"]);
      const markLoaded = (name, failed) => {
        pending.delete(name);
        if (failed) patch({ failed: true });
        if (pending.size === 0) patch({ ready: true });
      };

      APP_DOCS.forEach((name) => {
        unsubscribers.push(
          onSnapshot(
            appDoc(uid, name),
            (snapshot) => {
              const data = snapshot.exists() ? snapshot.data() : null;
              let value;
              if (name === "budget") {
                value = {
                  budget: Number(data?.budget) || 0,
                  spent: Number(data?.spent) || 0,
                };
              } else if (name === "profile") {
                value = {
                  displayName:
                    typeof data?.displayName === "string" ? data.displayName : "",
                };
              } else {
                value = Array.isArray(data?.items) ? data.items : [];
              }
              patch({ [name]: value });
              markLoaded(name, false);
            },
            (error) => {
              if (cancelled) return;
              console.error(`Error loading ${name}:`, error);
              showNotice(friendlyError(error, `Unable to load ${name}.`));
              markLoaded(name, true);
            }
          )
        );
      });

      unsubscribers.push(
        onSnapshot(
          remindersCollection(uid),
          (snapshot) => {
            patch({
              reminders: snapshot.docs.map((document) => ({
                id: document.id,
                ...document.data(),
              })),
            });
            markLoaded("reminders", false);
          },
          (error) => {
            if (cancelled) return;
            console.error("Reminder loading error:", error);
            showNotice(friendlyError(error, "Unable to load reminders."));
            markLoaded("reminders", true);
          }
        )
      );

      // Expense history: one document per transaction, live.
      unsubscribers.push(
        onSnapshot(
          expensesCollection(uid),
          (snapshot) => {
            patch({
              expenses: snapshot.docs.map((document) => ({
                id: document.id,
                ...document.data(),
              })),
            });
            markLoaded("expenses", false);
          },
          (error) => {
            if (cancelled) return;
            console.error("Expense loading error:", error);
            showNotice(friendlyError(error, "Unable to load expenses."));
            markLoaded("expenses", true);
          }
        )
      );
    })();

    return stop;
  }, [uid, studentActive]);

  useEffect(() => {
    localStorage.setItem("cdc-dark-mode", String(darkMode));
  }, [darkMode]);

  // Keeps the greeting / date correct while the app stays open (and right after
  // the tab wakes up again, because background timers can be paused).
  useEffect(() => {
    const refresh = () => setClock(new Date());
    const timer = setInterval(refresh, 60 * 1000);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // ------------------------------------------------ phone navigation drawer
  // Tracks whether we are in the phone layout. Growing past the phone width
  // (e.g. rotating a tablet) closes the drawer so it can never get "stuck".
  useEffect(() => {
    const query = window.matchMedia(MOBILE_QUERY);
    const onChange = (event) => {
      setIsMobile(event.matches);
      if (!event.matches) setMobileNavOpen(false);
    };
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  // While the drawer is open: Escape closes it and the page behind does not scroll.
  useEffect(() => {
    if (!mobileNavOpen) return undefined;

    const onKeyDown = (event) => {
      if (event.key === "Escape") setMobileNavOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    closeButtonRef.current?.focus(); // keyboard users land inside the drawer

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileNavOpen]);

  // When the drawer closes, hand focus back to the hamburger button.
  const drawerWasOpenRef = useRef(false);
  useEffect(() => {
    if (drawerWasOpenRef.current && !mobileNavOpen) {
      menuButtonRef.current?.focus();
    }
    drawerWasOpenRef.current = mobileNavOpen;
  }, [mobileNavOpen]);

  function goToPage(name) {
    setPage(name);
    setNotice("");
    setMobileNavOpen(false);
  }

  // ------------------------------------------------- reminder notifications
  // 1) Detect browser support once.
  // Checking support loads the Firebase Messaging code, which the first screen does
  // not need. So it runs only when its answer is needed: on the Settings page
  // (to show the Notifications switch) or when this device had push turned on
  // before (so it can be restored). Never before the Student data is on screen.
  useEffect(() => {
    if (!studentActive || !dataReady || !uid || pushSupport !== "checking") return undefined;
    const restoring = wasPushEnabled(uid) && permissionState() === "granted";
    if (page !== "Settings" && !restoring) return undefined;

    let active = true;
    const timer = setTimeout(
      () => {
        isPushSupported().then((supported) => {
          if (active) setPushSupport(supported ? "yes" : "no");
        });
      },
      page === "Settings" ? 0 : 1500
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [studentActive, dataReady, uid, page, pushSupport]);

  // 2) After login, silently restore push on this device if the user had it on
  //    and the browser permission is still granted. Never prompts.
  useEffect(() => {
    if (!uid || !studentActive || pushSupport !== "yes") return undefined;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPushPermission(permissionState());
    if (!wasPushEnabled(uid) || permissionState() !== "granted") {
      setPushEnabled(false);
      return undefined;
    }

    let active = true;
    enablePush(uid, { prompt: false })
      .then(() => active && setPushEnabled(true))
      .catch((error) => {
        console.error("Could not restore push notifications:", error);
        if (active) setPushEnabled(false);
      });

    return () => {
      active = false;
    };
  }, [uid, studentActive, pushSupport]);

  // 3) Marks a reminder as announced; returns false if this device already did.
  function claimInAppAlert(reminderId, dateTime) {
    const key = `${reminderId}|${dateTime}`;
    if (firedRef.current.has(key)) return false;
    firedRef.current.add(key);
    return true;
  }

  function announceReminder(reminderId, dateTime, title) {
    if (!claimInAppAlert(reminderId, dateTime)) return;
    showNotice(`⏰ Reminder: ${title}`, "reminder");
  }

  // 4) In-app alert while the app is open (only when notifications are enabled).
  useEffect(() => {
    if (!uid || !pushEnabled || !dataReady) return undefined;

    const tick = () => {
      const nowMs = Date.now();
      storeRef.current.reminders.forEach((reminder) => {
        if (reminder.notified !== false) return; // already handled / past when saved
        const when = parseLocalDateTime(reminder.dateTime);
        if (!when) return;
        const age = nowMs - when.getTime();
        if (age >= 0 && age < 10 * 60 * 1000) {
          announceReminder(reminder.id, reminder.dateTime, reminder.title);
        }
      });
    };

    tick();
    const timer = setInterval(tick, 10000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, pushEnabled, dataReady]);

  // 5) Messages from the service worker: a push that arrived while the app is
  //    visible (shown as a toast) and a click on a system notification.
  useEffect(() => {
    if (!uid || !pushEnabled || !("serviceWorker" in navigator)) return undefined;

    const onMessage = (event) => {
      const message = event.data;
      if (message?.type === "cdc-reminder" && message.data) {
        announceReminder(
          message.data.reminderId,
          message.data.dateTime,
          message.data.body || message.data.title
        );
      } else if (message?.type === "cdc-open-reminders") {
        setPage("Reminders");
      }
    };

    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, pushEnabled]);

  // 6) One-time, additive upgrade of reminders created before push existed:
  //    adds `fireAt` + `notified` only (nothing else is changed or deleted).
  //    Old reminders that are already in the past are marked notified so they
  //    are never sent retroactively.
  useEffect(() => {
    if (!uid || !dataReady) return;

    reminders.forEach((reminder) => {
      if (reminder.fireAt || backfilledRef.current.has(reminder.id)) return;
      const when = parseLocalDateTime(reminder.dateTime);
      if (!when) return;

      backfilledRef.current.add(reminder.id);
      updateDoc(doc(remindersCollection(uid), reminder.id), {
        fireAt: Timestamp.fromDate(when),
        notified: when.getTime() <= Date.now(),
      }).catch((error) => {
        backfilledRef.current.delete(reminder.id);
        console.error("Could not upgrade reminder:", error);
      });
    });
  }, [uid, dataReady, reminders]);

  // 7) The existing "Notifications" switch in Settings.
  async function handleToggleNotifications(checked) {
    if (!user || pushBusy) return;

    if (pushSupport !== "yes") {
      showNotice("Notifications are not supported in this browser.", "warn");
      return;
    }

    setPushBusy(true);

    try {
      if (checked) {
        await enablePush(user.uid, { prompt: true });
        setPushEnabled(true);
        showNotice("Notifications turned on");
      } else {
        setPushEnabled(false);
        await disablePush(user.uid, { forget: true });
        showNotice("Notifications turned off");
      }
    } catch (error) {
      console.error("Notification setting error:", error?.code, error);
      setPushEnabled(false);

      if (error?.code === "denied" || error?.code === "messaging/permission-blocked") {
        showNotice("Notifications are blocked. Allow them in your browser's site settings.", "warn");
      } else if (error?.code === "dismissed") {
        showNotice("Notification permission was not granted.", "warn");
      } else if (error?.code === "not-configured") {
        showNotice("Push is not configured yet (missing VAPID key).", "warn");
      } else if (error?.code === "messaging/token-subscribe-failed") {
        // Typical causes: wrong VAPID key, or the API key / Firebase Cloud
        // Messaging API is restricted in Google Cloud.
        showNotice(
          "Could not register this device with Firebase Cloud Messaging. Check the VAPID key and that the Firebase Cloud Messaging API is enabled for your API key.",
          "warn"
        );
      } else if (error?.code === "messaging/failed-service-worker-registration") {
        showNotice(
          "Could not load the notification service worker (firebase-messaging-sw.js). Check that it is deployed next to index.html.",
          "warn"
        );
      } else if (checked) {
        showNotice(friendlyError(error, "Could not turn on notifications. Please try again."), "warn");
      } else {
        showNotice("Notifications turned off");
      }
    } finally {
      setPushPermission(permissionState());
      setPushBusy(false);
    }
  }

  async function handleGoogleLogin() {
    setLoginError("");
    setSigningIn(true);

    try {
      await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
      // onAuthStateChanged resets the UI and opens Home.
    } catch (error) {
      console.error("Google login error:", error);
      if (
        error?.code !== "auth/popup-closed-by-user" &&
        error?.code !== "auth/cancelled-popup-request"
      ) {
        setLoginError(
          error?.code === "auth/popup-blocked"
            ? "Your browser blocked the sign-in popup. Please allow popups and try again."
            : "Login failed. Please try again."
        );
      }
    } finally {
      setSigningIn(false);
    }
  }

  async function handleLogout() {
    setIsLoggingOut(true);

    try {
      // While still signed in, remove THIS device from the account's push list so
      // the next person using this browser never receives this account's reminders.
      // (The "enabled" preference is kept and restored when the same user returns.)
      if (user && pushEnabled) {
        try {
          await disablePush(user.uid, { forget: false });
        } catch {
          // Not fatal: stale tokens are cleaned up by the server when FCM rejects them.
        }
      }
      setPushEnabled(false);

      // Detach Firestore listeners first so they don't error after sign-out.
      stopListenersRef.current();
      await signOut(auth);
    } catch (error) {
      console.error("Logout error:", error);
      showNotice("Logout failed. Please try again.");
    } finally {
      setIsLoggingOut(false);
    }
  }

  // ------------------------------------------------------------ persistence
  // Updates local state immediately (optimistic) and writes to Firestore.
  // Always computed from storeRef so rapid clicks never use stale data.
  async function persist(name, value) {
    const current = storeRef.current;

    if (!user || current.uid !== user.uid || !current.ready) {
      showNotice("Your data is still loading. Please try again in a moment.");
      return false;
    }

    commit({ ...current, [name]: value });

    try {
      // Budget and profile are small objects; everything else is { items: [...] }.
      await setDoc(
        appDoc(user.uid, name),
        name === "budget" || name === "profile" ? value : { items: value }
      );
      return true;
    } catch (error) {
      console.error(`Error saving ${name}:`, error);
      showNotice(friendlyError(error, `Unable to save ${name}. Please try again.`));
      return false;
    }
  }

  const updateList = (name, change) => persist(name, change(storeRef.current[name]));

  const LIST_LABELS = {
    subjects: "Subject",
    tasks: "Task",
    carry: "Item",
    timetable: "Timetable entry",
    events: "Event",
  };

  // Success toasts are shown right away (the UI already updated optimistically);
  // if the Firestore write fails, persist() replaces it with an error toast.
  function toggleInList(name, id) {
    const item = storeRef.current[name].find((entry) => entry.id === id);
    if (!item) return;

    const done = !item.done;
    showNotice(
      name === "tasks"
        ? done
          ? "Task completed"
          : "Task marked pending"
        : done
          ? "Item checked"
          : "Item unchecked"
    );

    return updateList(name, (list) =>
      list.map((entry) => (entry.id === id ? { ...entry, done } : entry))
    );
  }

  function removeFromList(name, id) {
    if (editing?.list === name && editing.id === id) setEditing(null);
    showNotice(`${LIST_LABELS[name]} deleted`);
    return updateList(name, (list) => list.filter((entry) => entry.id !== id));
  }

  // ----------------------------------------------------- inline rename (edit)
  const isEditing = (list, id) => editing?.list === list && editing.id === id;

  function startEdit(list, item) {
    setEditing({ list, id: item.id, value: item.name });
  }

  function submitEdit() {
    if (!editing) return;

    const { list, id } = editing;
    const name = editing.value.trim();

    if (!name) {
      showNotice(`Please enter a ${LIST_LABELS[list].toLowerCase()} name.`);
      return;
    }

    const current = storeRef.current[list].find((entry) => entry.id === id);
    if (!current) {
      setEditing(null);
      return;
    }

    if (current.name === name) {
      setEditing(null);
      return;
    }

    if (
      storeRef.current[list].some(
        (entry) => entry.id !== id && entry.name.toLowerCase() === name.toLowerCase()
      )
    ) {
      showNotice(`This ${LIST_LABELS[list].toLowerCase()} already exists!`);
      return;
    }

    updateList(list, (items) =>
      items.map((entry) => (entry.id === id ? { ...entry, name } : entry))
    );
    setEditing(null);
    showNotice(`${LIST_LABELS[list]} updated`);
  }

  function renderEditForm(list) {
    return (
      <form
        className="inline-edit"
        onSubmit={(event) => {
          event.preventDefault();
          submitEdit();
        }}
      >
        <input
          autoFocus
          value={editing.value}
          maxLength={100}
          aria-label={`Edit ${LIST_LABELS[list].toLowerCase()} name`}
          onChange={(event) =>
            setEditing((old) => ({ ...old, value: event.target.value }))
          }
          onKeyDown={(event) => {
            if (event.key === "Escape") setEditing(null);
          }}
        />
        <button className="edit-save" type="submit" aria-label="Save">
          <Check size={15} />
        </button>
        <button
          className="edit-cancel"
          type="button"
          onClick={() => setEditing(null)}
          aria-label="Cancel edit"
        >
          <X size={15} />
        </button>
      </form>
    );
  }

  // --------------------------------------------------------------- subjects
  function addSubject() {
    const name = newSubject.trim();
    if (!name) return;

    if (
      storeRef.current.subjects.some(
        (subject) => subject.name.toLowerCase() === name.toLowerCase()
      )
    ) {
      showNotice("This subject already exists!");
      return;
    }

    updateList("subjects", (list) => [
      ...list,
      { id: makeId(), name, type: "Theory" },
    ]);
    setNewSubject("");
    showNotice("Subject added successfully!");
  }

  // ------------------------------------------------------------------ tasks
  // The Home "Today's Checklist" and the Tasks page share this single list.
  function addTask(rawName, clearInput) {
    const name = rawName.trim();
    if (!name) {
      showNotice("Please enter a task name.");
      return;
    }

    if (
      storeRef.current.tasks.some(
        (task) => task.name.toLowerCase() === name.toLowerCase()
      )
    ) {
      showNotice("This task already exists!");
      return;
    }

    updateList("tasks", (list) => [
      ...list,
      { id: makeId(), name, done: false, due: "Today" },
    ]);
    clearInput("");
    showNotice("Task added");
  }

  const toggleTask = (taskId) => toggleInList("tasks", taskId);
  const deleteTask = (taskId) => removeFromList("tasks", taskId);

  // ------------------------------------------------------- things to carry
  function addCarryItem() {
    const name = newCarry.trim();
    if (!name) return;

    if (
      storeRef.current.carry.some(
        (item) => item.name.toLowerCase() === name.toLowerCase()
      )
    ) {
      showNotice("This item is already in your checklist!");
      return;
    }

    updateList("carry", (list) => [...list, { id: makeId(), name, done: false }]);
    setNewCarry("");
    showNotice("Item added");
  }

  // -------------------------------------------------------------- timetable
  function resetTimetableForm() {
    setTtDay("Monday");
    setTtSubject("");
    setTtTime("09:00");
    setEditingTimetableId(null);
  }

  function saveTimetableEntry() {
    const subject = ttSubject.trim();

    if (!subject || !ttTime) {
      showNotice("Enter a subject and a time for the timetable entry.");
      return;
    }

    const duplicate = storeRef.current.timetable.some(
      (entry) =>
        entry.id !== editingTimetableId &&
        entry.day === ttDay &&
        entry.time === ttTime &&
        entry.subject.toLowerCase() === subject.toLowerCase()
    );

    if (duplicate) {
      showNotice("This timetable entry already exists!");
      return;
    }

    if (editingTimetableId) {
      updateList("timetable", (list) =>
        list.map((entry) =>
          entry.id === editingTimetableId
            ? { ...entry, day: ttDay, subject, time: ttTime }
            : entry
        )
      );
      showNotice("Timetable entry updated!");
    } else {
      updateList("timetable", (list) => [
        ...list,
        { id: makeId(), day: ttDay, subject, time: ttTime },
      ]);
      showNotice("Timetable entry added!");
    }

    resetTimetableForm();
  }

  function editTimetableEntry(entry) {
    setTtDay(entry.day);
    setTtSubject(entry.subject);
    setTtTime(entry.time);
    setEditingTimetableId(entry.id);
  }

  function deleteTimetableEntry(entryId) {
    if (editingTimetableId === entryId) resetTimetableForm();
    removeFromList("timetable", entryId);
  }

  // -------------------------------------------------------------- reminders
  async function saveReminder() {
    const title = reminderTitle.trim();

    if (!title || !reminderDate || !reminderTime) {
      showNotice("Enter reminder title, date and time.");
      return;
    }

    if (!user) return;

    try {
      const dateTime = joinDateTime(reminderDate, reminderTime);
      const when = parseLocalDateTime(dateTime);

      if (!when) {
        showNotice("Please choose a valid date and time.");
        return;
      }

      // `fireAt` is the exact instant (UTC) in the user's own timezone, so the
      // server never has to guess a timezone. `notified` is false only for
      // reminders that are still in the future, so saving a past time never
      // triggers a push.
      const isFuture = when.getTime() > Date.now();
      const reminderData = {
        title,
        dateTime,
        fireAt: Timestamp.fromDate(when),
        notified: !isFuture,
        updatedAt: serverTimestamp(),
      };

      if (editingReminderId) {
        await updateDoc(
          doc(remindersCollection(user.uid), editingReminderId),
          reminderData
        );
        showNotice("Reminder updated successfully!");
      } else {
        await addDoc(remindersCollection(user.uid), {
          ...reminderData,
          createdAt: serverTimestamp(),
        });
        showNotice("Reminder added successfully!");
      }

      resetReminderForm();
    } catch (error) {
      console.error("Reminder save error:", error);
      showNotice(friendlyError(error, "Unable to save reminder. Please try again."));
    }
  }

  function resetReminderForm() {
    setReminderTitle("");
    setReminderDate("");
    setReminderTime("09:00");
    setEditingReminderId(null);
  }

  function editReminder(reminder) {
    const { date, time } = splitDateTime(reminder.dateTime);
    setReminderTitle(reminder.title);
    setReminderDate(date);
    setReminderTime(time);
    setEditingReminderId(reminder.id);
  }

  async function deleteReminder(reminderId) {
    if (!user) return;

    try {
      await deleteDoc(doc(remindersCollection(user.uid), reminderId));
      if (editingReminderId === reminderId) resetReminderForm();
      showNotice("Reminder deleted successfully!");
    } catch (error) {
      console.error("Reminder delete error:", error);
      showNotice(friendlyError(error, "Unable to delete reminder."));
    }
  }

  // ----------------------------------------------------------------- budget
  // The budget field is edited locally and saved once when the user finishes
  // (Enter or leaving the field), so we do not write to Firestore per keystroke.
  useEffect(() => {
     // eslint-disable-next-line react-hooks/set-state-in-effect
    setBudgetDraft(String(budget));
  }, [budget]);

  const isDataReady = () => {
    const current = storeRef.current;
    return Boolean(user && current.uid === user.uid && current.ready);
  };

  async function commitBudget() {
    const value = money(Math.max(0, Number(budgetDraft)));

    if (budgetDraft.trim() === "" || !Number.isFinite(value)) {
      setBudgetDraft(String(storeRef.current.budget.budget));
      showNotice("Enter a valid budget amount.");
      return;
    }

    if (value === money(storeRef.current.budget.budget)) {
      setBudgetDraft(String(value));
      return;
    }

    if (!isDataReady()) {
      showNotice("Your data is still loading. Please try again in a moment.");
      return;
    }

    showNotice("Budget updated");

    try {
      // merge: only the limit changes; the running "spent" total is left alone.
      await setDoc(appDoc(user.uid, "budget"), { budget: value }, { merge: true });
    } catch (error) {
      console.error("Budget save error:", error);
      showNotice(friendlyError(error, "Unable to save budget. Please try again."));
    }
  }

  async function addExpense() {
    const amount = money(Number(expense));

    if (!expense || !Number.isFinite(amount) || amount <= 0) {
      showNotice("Enter a valid expense amount.");
      return;
    }

    if (amount > 100000000) {
      showNotice("Please enter a smaller expense amount.");
      return;
    }

    if (!isDataReady()) {
      showNotice("Your data is still loading. Please try again in a moment.");
      return;
    }

    const description = expenseDescription.trim().slice(0, 80);
    const date = expenseDate || todayDateString();

    // The history list updates instantly from Firestore's local cache; the
    // toast/reset happen right away and an error toast replaces them on failure.
    setExpense("");
    setExpenseDescription("");
    showNotice("Expense added");

    try {
      await addExpenseTransaction(user.uid, { amount, description, date });
    } catch (error) {
      console.error("Expense save error:", error);
      showNotice(friendlyError(error, "Unable to save expense. Please try again."));
    }
  }

  async function deleteExpense(expenseItem) {
    if (!isDataReady()) return;

    showNotice("Expense deleted");

    try {
      await deleteExpenseTransaction(user.uid, expenseItem.id, expenseItem.amount);
    } catch (error) {
      console.error("Expense delete error:", error);
      showNotice(friendlyError(error, "Unable to delete expense. Please try again."));
    }
  }

  // ---------------------------------------------------------------- profile
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNameDraft(customName);
  }, [customName]);

  function startNameEdit() {
    setNameDraft(customName || user?.displayName || "");
    setNameEditing(true);
  }

  // Cancel keeps the saved username exactly as it was.
  function cancelNameEdit() {
    setNameDraft(customName);
    setNameEditing(false);
  }

  async function saveName(rawValue) {
    const name = rawValue.replace(/\s+/g, " ").trim();

    if (name.length > 40) {
      showNotice("Please keep your name under 40 characters.");
      return;
    }

    // Nothing to save: same as the saved name, or same as the Google name that is
    // already being shown because no custom name is set.
    if (name === customName || (!customName && name === (user?.displayName || ""))) {
      setNameDraft(customName);
      setNameEditing(false);
      return;
    }

    if (!isDataReady()) {
      showNotice("Your data is still loading. Please try again in a moment.");
      return;
    }

    setNameEditing(false);
    showNotice(name ? "Name updated" : "Using your Google name");

    try {
      await saveDisplayName(user.uid, name);
    } catch (error) {
      console.error("Name save error:", error);
      showNotice(friendlyError(error, "Unable to save your name. Please try again."));
    }
  }

  // --------------------------------------------------------- clear all data
  async function handleClearAllData() {
    if (!user) return;

    setIsClearing(true);

    try {
      await clearAllUserData(user.uid);
      resetFormState();
      setPage("Settings");
      showNotice("All your data has been deleted.");
    } catch (error) {
      console.error("Clear data error:", error);
      showNotice(friendlyError(error, "Unable to clear your data. Please try again."));
    } finally {
      setIsClearing(false);
      setConfirmClearOpen(false);
    }
  }

  // ---------------------------------------------------------------- derived
  const today = clock;
  const dateText = cachedFormatter("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(today);

  const completedTasks = tasks.filter((task) => task.done).length;
  const remainingBudget = stats.remaining;
  const { isOverBudget, percentUsed, barWidth, earlierSpending } = stats;

  // Expense history, newest first (date, then time of entry). A transaction whose
  // server timestamp is still pending counts as "now" so it appears at the top.
  const createdMillis = (item) => item.createdAt?.toMillis?.() ?? Date.now();
  // The lists below are each used by one screen only, so they are only worked out
  // while that screen is open (this function re-runs on every keystroke and every
  // Firestore update, on every screen).
  const sortedExpenses = (page !== "Budget" ? [] : [...expenses]).sort(
    (a, b) =>
      String(b.date).localeCompare(String(a.date)) ||
      createdMillis(b) - createdMillis(a)
  );
  const now = new Date();
  const upcomingReminder = (page !== "Home" ? [] : reminders)
    .map((reminder) => ({ ...reminder, when: parseLocalDateTime(reminder.dateTime) }))
    .filter((reminder) => reminder.when && reminder.when >= now)
    .sort((a, b) => a.when - b.when)[0];

  const sortedReminders = (page !== "Reminders" ? [] : reminders)
    .map((reminder) => ({ ...reminder, when: parseLocalDateTime(reminder.dateTime) }))
    .sort((a, b) => (a.when?.getTime() ?? 0) - (b.when?.getTime() ?? 0));

  const sortedTimetable = (page !== "Subjects" ? [] : [...timetable]).sort(
    (a, b) =>
      DAYS.indexOf(a.day) - DAYS.indexOf(b.day) ||
      String(a.time).localeCompare(String(b.time))
  );

  // The collapsed (icon-only) sidebar is a desktop/tablet feature; the phone
  // drawer always shows full labels.
  const isCollapsed = collapsed && !isMobile;

  const navigation = [
    { name: "Home", icon: Home },
    { name: "Subjects", icon: BookOpen },
    { name: "Tasks", icon: ClipboardList },
    { name: "Calendar", icon: CalendarDays },
    { name: "Reminders", icon: Bell },
    { name: "Budget", icon: Wallet },
    { name: "Settings", icon: Settings },
  ];

  // ------------------------------------------------------------ gate screens
  if (authLoading) {
    return <div className="login-screen">Loading...</div>;
  }

  if (!user) {
    return (
      <div className="login-screen">
        <div className="login-card">
          <div className="login-logo">
            <GraduationCap size={32} />
          </div>

          <h1>College Day Companion</h1>
          <p>Your college life, organized in one place.</p>

          <button
            className="google-login-btn"
            onClick={handleGoogleLogin}
            disabled={signingIn}
          >
            <img
              decoding="async"
              src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
              alt=""
              width="20"
            />
            {signingIn ? "Signing in..." : "Continue with Google"}
          </button>

          {loginError && <p className="login-error">{loginError}</p>}
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------ access gate
  // Which workspaces may this person open? This only decides what is SHOWN;
  // the real protection is the Firestore security rules.
  if (access.status === "checking") {
    return <div className="login-screen">Checking access...</div>;
  }

  if (access.status === "error" && !accessSkipped) {
    return (
      <div className="login-screen">
        <div className="login-card">
          <h1>Couldn't check your access</h1>
          <p>
            We couldn't confirm whether you have Teacher or Admin access. Please check your
            connection and try again.
          </p>
          <button className="google-login-btn" onClick={access.retry}>
            Try again
          </button>
          <button
            className="google-login-btn"
            style={{ marginTop: 10 }}
            onClick={() => setAccessSkipped(true)}
          >
            Continue to Student Mode
          </button>
        </div>
      </div>
    );
  }

  const allowedWorkspaces = access.status === "ready" ? access.workspaces : ["student"];
  const workspace = resolveWorkspace(allowedWorkspaces, appMode);
  // Only accounts with more than one workspace get "Change workspace" (in the
  // account area). Normal students never see it.
  const changeWorkspace = allowedWorkspaces.length > 1 ? () => setAppMode(null) : undefined;
  const accountProfile = {
    uid: user.uid,
    name: user.displayName || "",
    email: user.email || "",
    photoURL: user.photoURL || "",
  };

  if (workspace === null) {
    return (
      <WorkspaceChooser
        workspaces={allowedWorkspaces}
        name={user.displayName || ""}
        email={user.email || ""}
        onChoose={setAppMode}
        onLogout={handleLogout}
        isLoggingOut={isLoggingOut}
      />
    );
  }

  if (workspace === "teacher") {
    return (
      <Suspense fallback={<div className="login-screen">Loading...</div>}>
        <TeacherApp
          profile={{ ...accountProfile, name: accountProfile.name || "Teacher" }}
          onLogout={handleLogout}
          isLoggingOut={isLoggingOut}
          onChangeWorkspace={changeWorkspace}
        />
      </Suspense>
    );
  }

  if (workspace === "admin") {
    return (
      <Suspense fallback={<div className="login-screen">Loading...</div>}>
        <AdminApp
          profile={{ ...accountProfile, name: accountProfile.name || "Admin" }}
          onLogout={handleLogout}
          isLoggingOut={isLoggingOut}
          onChangeWorkspace={changeWorkspace}
        />
      </Suspense>
    );
  }

  // ---------------------------------------------------------- Student Mode
  if (!dataReady) {
    return <div className="login-screen">Loading your data...</div>;
  }

  return (
    <div className={`app-layout ${darkMode ? "dark-mode" : ""}`}>
      {/* Phones only (hidden by CSS elsewhere): top bar with the menu button. */}
      <header className="mobile-topbar">
        <button
          ref={menuButtonRef}
          type="button"
          className="menu-button"
          onClick={() => setMobileNavOpen(true)}
          aria-label="Open navigation menu"
          aria-expanded={mobileNavOpen}
          aria-controls="app-sidebar"
        >
          <Menu size={20} />
        </button>

        <div className="brand">
          <div className="brand-icon">
            <Backpack size={19} />
          </div>
          <span className="brand-name">College Day Companion</span>
        </div>
      </header>

      {/* Phones only: dims the page behind the open drawer; tap to close. */}
      <div
        className={`drawer-backdrop ${mobileNavOpen ? "visible" : ""}`}
        onClick={() => setMobileNavOpen(false)}
        aria-hidden="true"
      />

      <aside
        id="app-sidebar"
        className={`sidebar ${isCollapsed ? "sidebar-collapsed" : ""} ${
          mobileNavOpen ? "sidebar-open" : ""
        }`}
      >
        <div className="sidebar-header">
          <div className="brand">
            <div className="brand-icon">
              <Backpack size={23} />
            </div>
            <span className="brand-name">
              College Day
              <br />
              Companion
            </span>
          </div>

          <button
            className="sidebar-toggle"
            onClick={() => setCollapsed(!collapsed)}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
          </button>

          <button
            ref={closeButtonRef}
            type="button"
            className="sidebar-close"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        <p className="sidebar-tagline">Plan · Organize · Make it Happen</p>
        <nav className="sidebar-nav">
          {navigation.map(({ name, icon: Icon }) => (
            <p
              key={name}
              className={page === name ? "active" : ""}
              onClick={() => goToPage(name)}
              onPointerEnter={name === "Calendar" ? prefetchCalendar : undefined}
              title={isCollapsed ? name : ""}
            >
              <Icon size={18} />
              <span>{name}</span>
            </p>
          ))}
        </nav>

        <div className="sidebar-profile">
          <button
            className="profile-avatar"
            onClick={() => goToPage("Profile")}
            aria-label="Open profile"
          >
            {user.photoURL && !photoError ? (
              <img
                decoding="async"
                src={user.photoURL}
                alt=""
                onError={() => setPhotoError(true)}
              />
            ) : (
              <UserRound size={20} />
            )}
          </button>

          <div className="profile-details">
            <strong>{userName}</strong>
            <small>{user.email || ""}</small>
          </div>
        </div>
      </aside>

      <main className="main-content">
        {view.failed && (
          <div className="data-error-banner" role="alert">
            Some of your data could not be loaded. If this says access was denied,
            publish the project's firestore.rules in Firebase, then refresh.
          </div>
        )}

        {notice && (
          <div
            className={`custom-notification toast-${noticeTone}`}
            role="status"
            aria-live="polite"
          >
            <span className="notification-icon">
              {noticeTone === "success" ? "✓" : noticeTone === "reminder" ? "⏰" : "!"}
            </span>
            <p>{notice}</p>
            <button
              className="notification-close"
              onClick={() => setNotice("")}
              aria-label="Close notification"
            >
              ×
            </button>
          </div>
        )}

        {page === "Home" && (
          <>
            <header className="welcome-section">
              <div>
                <span className="date-label">{dateText.toUpperCase()}</span>
                <h1>
                  {getGreeting(clock)}, {userName}!
                </h1>
              </div>

              <div className="home-header-actions">
                <Bell size={19} />
              </div>
            </header>

            <section className="motivation-banner">
              <div>
                <p>“Small steps every day”</p>
                <strong>lead to big results.</strong>
              </div>
            </section>

            <h2 className="section-title">Today</h2>

            <section className="summary-cards">
              <article className="summary-card home-summary">
                <div className="summary-heading">
                  <BookOpen size={18} />
                  <strong>Subjects</strong>
                </div>
                {subjects.length === 0 && <p className="mini-row">No subjects yet</p>}
                {subjects.slice(0, 3).map((subject) => (
                  <p className="mini-row" key={subject.id}>
                    <span>•</span> {subject.name}
                  </p>
                ))}
                <button className="text-link" onClick={() => setPage("Subjects")}>
                  View all →
                </button>
              </article>

              <article className="summary-card home-summary">
                <div className="summary-heading green-heading">
                  <ClipboardList size={18} />
                  <strong>Assignment</strong>
                </div>
                {tasks.filter((task) => !task.done).length === 0 && (
                  <p className="mini-row">Nothing pending</p>
                )}
                {tasks
                  .filter((task) => !task.done)
                  .slice(0, 2)
                  .map((task) => (
                    <p className="mini-row" key={task.id}>
                      <span>○</span> {task.name}
                    </p>
                  ))}
                <button className="text-link" onClick={() => setPage("Tasks")}>
                  View →
                </button>
              </article>

              <article className="summary-card home-summary">
                <div className="summary-heading">
                  <Backpack size={18} />
                  <strong>Things to Carry</strong>
                </div>
                {carry.length === 0 && <p className="mini-row">No items yet</p>}
                {carry.slice(0, 3).map((item) => (
                  <label className="mini-row mini-check" key={item.id}>
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={() => toggleInList("carry", item.id)}
                    />
                    {item.name}
                  </label>
                ))}
                <button className="text-link" onClick={() => setPage("Tasks")}>
                  View all →
                </button>
              </article>
            </section>

            <section className="home-middle-grid">
              <button
                className="mini-info-card"
                onClick={() => setPage("Budget")}
              >
                <span className="round-icon budget-icon">₹</span>
                <span>
                  <small>Today's Budget</small>
                  <strong>₹{remainingBudget}</strong>
                </span>
              </button>

              <button
                className="mini-info-card reminder-card"
                onClick={() => setPage("Reminders")}
              >
                <span className="round-icon reminder-icon">
                  <Clock size={21} />
                </span>

                <span>
                  <small>Important Reminder</small>

                  <strong>
                    {upcomingReminder ? upcomingReminder.title : "No reminders yet"}
                  </strong>

                  {upcomingReminder && (
                    <small>
                      {formatReminderDateTime(upcomingReminder.dateTime, {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </small>
                  )}
                </span>
              </button>
            </section>

            <section className="home-checklist">
              <h2>Today's Checklist</h2>
              <div className="checklist-box">
                {tasks.map((item) => (
                  <div className="checklist-row" key={item.id}>
                    {isEditing("tasks", item.id) ? (
                      renderEditForm("tasks")
                    ) : (
                      <label>
                        <input
                          type="checkbox"
                          checked={item.done}
                          onChange={() => toggleTask(item.id)}
                        />

                        <span className={item.done ? "completed" : ""}>
                          {item.name}
                        </span>
                      </label>
                    )}

                    <span className="row-actions">
                      <button
                        className="icon-button"
                        onClick={() => startEdit("tasks", item)}
                        aria-label={`Edit ${item.name}`}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        className="icon-button"
                        onClick={() => deleteTask(item.id)}
                        aria-label={`Delete ${item.name}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </span>
                  </div>
                ))}

                {tasks.length === 0 && (
                  <p className="empty-message">Your checklist is empty. Add your first item below.</p>
                )}

                <form
                  className="inline-add"
                  onSubmit={(event) => {
                    event.preventDefault();
                    addTask(newChecklist, setNewChecklist);
                  }}
                >
                  <input
                    value={newChecklist}
                    onChange={(event) => setNewChecklist(event.target.value)}
                    placeholder="Add checklist item..."
                    aria-label="New checklist item"
                  />
                  <button className="add-btn" type="submit" aria-label="Add checklist item">
                    <Plus size={16} />
                  </button>
                </form>
              </div>
              <p className="encouragement">Keep going, one task at a time.</p>
            </section>
          </>
        )}

        {page === "Subjects" && (
          <>
            <header className="page-header">
              <div>
                <span className="date-label">YOUR STUDY SPACE</span>
                <h1>Subjects & Timetable</h1>
                <p>Keep your classes organized in one place.</p>
              </div>
              <BookOpen size={30} />
            </header>

            <section className="card page-card">
              <h2>My Subjects ({subjects.length})</h2>
              <form
                className="add-subject"
                onSubmit={(event) => {
                  event.preventDefault();
                  addSubject();
                }}
              >
                <input
                  value={newSubject}
                  onChange={(event) => setNewSubject(event.target.value)}
                  placeholder="Enter subject name"
                  aria-label="Subject name"
                />
                <button className="add-btn" type="submit">
                  <Plus size={16} /> Add Subject
                </button>
              </form>

              <div className="subject-table">
                {subjects.map((subject) => (
                  <div className="subject-row" key={subject.id}>
                    <span className="subject-color" />
                    <div>
                      {isEditing("subjects", subject.id) ? (
                        renderEditForm("subjects")
                      ) : (
                        <>
                          <strong>{subject.name}</strong>
                          <small>{subject.type}</small>
                        </>
                      )}
                    </div>
                    <span className="row-actions">
                      <button
                        className="edit-btn"
                        onClick={() => startEdit("subjects", subject)}
                        aria-label={`Edit ${subject.name}`}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        className="delete-btn"
                        onClick={() => removeFromList("subjects", subject.id)}
                        aria-label={`Delete ${subject.name}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </span>
                  </div>
                ))}
                {subjects.length === 0 && (
                  <p className="empty-message">No subjects yet. Add one above.</p>
                )}
              </div>
            </section>

            <section className="card page-card">
              <h2>
                <CalendarDays size={19} /> Weekly Timetable
              </h2>

              <form
                className="timetable-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  saveTimetableEntry();
                }}
              >
                <select
                  value={ttDay}
                  onChange={(event) => setTtDay(event.target.value)}
                  aria-label="Day"
                >
                  {DAYS.map((day) => (
                    <option key={day} value={day}>
                      {day}
                    </option>
                  ))}
                </select>

                <input
                  list="timetable-subjects"
                  value={ttSubject}
                  onChange={(event) => setTtSubject(event.target.value)}
                  placeholder="Subject"
                  aria-label="Timetable subject"
                  maxLength={60}
                />
                <datalist id="timetable-subjects">
                  {subjects.map((subject) => (
                    <option key={subject.id} value={subject.name} />
                  ))}
                </datalist>

                <input
                  type="time"
                  value={ttTime}
                  onChange={(event) => setTtTime(event.target.value)}
                  aria-label="Class time"
                />

                <button className="add-btn" type="submit">
                  <Plus size={16} />
                  {editingTimetableId ? "Update" : "Add"}
                </button>

                {editingTimetableId && (
                  <button
                    type="button"
                    className="delete-btn"
                    onClick={resetTimetableForm}
                  >
                    Cancel
                  </button>
                )}
              </form>

              {sortedTimetable.length > 0 ? (
                <div className="timetable-list">
                  {sortedTimetable.map((entry) => (
                    <div
                      className={`timetable-entry ${
                        editingTimetableId === entry.id ? "editing" : ""
                      }`}
                      key={entry.id}
                    >
                      <strong className="tt-day">{entry.day}</strong>
                      <span className="tt-subject">{entry.subject}</span>
                      <span className="tt-time">{formatTime(entry.time)}</span>

                      <div className="reminder-actions">
                        <button
                          type="button"
                          className="text-link"
                          onClick={() => editTimetableEntry(entry)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="delete-btn"
                          onClick={() => deleteTimetableEntry(entry.id)}
                          aria-label={`Delete ${entry.subject} on ${entry.day}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="empty-message">
                  No timetable entries yet. Add your first class above.
                </p>
              )}
            </section>
          </>
        )}

        {page === "Tasks" && (
          <>
            <header className="page-header">
              <div>
                <span className="date-label">STAY ON TRACK</span>
                <h1>Tasks & To-Do</h1>
                <p>One task at a time. You've got this!</p>
              </div>
              <ClipboardList size={30} />
            </header>

            <div className="page-grid">
              <section className="card page-card">
                <div className="section-heading-row">
                  <h2>Your Tasks</h2>
                  <span className="task-count">
                    {completedTasks}/{tasks.length} completed
                  </span>
                </div>

                <form
                  className="add-subject"
                  onSubmit={(event) => {
                    event.preventDefault();
                    addTask(newTask, setNewTask);
                  }}
                >
                  <input
                    value={newTask}
                    onChange={(event) => setNewTask(event.target.value)}
                    placeholder="What do you need to do?"
                    aria-label="New task"
                  />
                  <button className="add-btn" type="submit">
                    <Plus size={16} /> Add Task
                  </button>
                </form>

                <div className="task-list">
                  {tasks.map((task) => (
                    <div className="task-item task-page-row" key={task.id}>
                      {isEditing("tasks", task.id) ? (
                        renderEditForm("tasks")
                      ) : (
                        <label>
                          <input
                            type="checkbox"
                            checked={task.done}
                            onChange={() => toggleTask(task.id)}
                          />
                          <span className={task.done ? "completed" : ""}>
                            {task.name}
                            <small>{task.due}</small>
                          </span>
                        </label>
                      )}
                      <span className="row-actions">
                        <button
                          className="edit-btn"
                          onClick={() => startEdit("tasks", task)}
                          aria-label={`Edit ${task.name}`}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          className="delete-btn"
                          onClick={() => deleteTask(task.id)}
                          aria-label={`Delete ${task.name}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </span>
                    </div>
                  ))}
                  {tasks.length === 0 && (
                    <p className="empty-message">No tasks yet. Add your first task.</p>
                  )}
                </div>
              </section>

              <section className="card page-card">
                <h2>
                  <Backpack size={19} /> Things to Carry
                </h2>
                <form
                  className="add-subject"
                  onSubmit={(event) => {
                    event.preventDefault();
                    addCarryItem();
                  }}
                >
                  <input
                    value={newCarry}
                    onChange={(event) => setNewCarry(event.target.value)}
                    placeholder="Add an item to carry"
                    aria-label="New carry item"
                  />
                  <button className="add-btn" type="submit">
                    <Plus size={16} /> Add Item
                  </button>
                </form>

                {carry.map((item) => (
                  <div className="task-item task-page-row" key={item.id}>
                    {isEditing("carry", item.id) ? (
                      renderEditForm("carry")
                    ) : (
                      <label>
                        <input
                          type="checkbox"
                          checked={item.done}
                          onChange={() => toggleInList("carry", item.id)}
                        />
                        <span className={item.done ? "completed" : ""}>
                          {item.name}
                        </span>
                      </label>
                    )}
                    <span className="row-actions">
                      <button
                        className="edit-btn"
                        onClick={() => startEdit("carry", item)}
                        aria-label={`Edit ${item.name}`}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        className="delete-btn"
                        onClick={() => removeFromList("carry", item.id)}
                        aria-label={`Delete ${item.name}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </span>
                  </div>
                ))}
                {carry.length === 0 && (
                  <p className="empty-message">No items yet. Add something to carry.</p>
                )}
              </section>
            </div>
          </>
        )}

        {page === "Calendar" && (
          <Suspense fallback={<p className="empty-message">Loading calendar...</p>}>
            <StudentCalendar
              timetable={timetable}
              subjects={subjects}
              events={events}
              reminders={reminders}
              tasks={tasks}
              now={clock}
              notify={showNotice}
              onAddEvent={(event) =>
                updateList("events", (list) => [...list, { id: makeId(), ...event }])
              }
              onDeleteEvent={(id) => removeFromList("events", id)}
            />
          </Suspense>
        )}

        {page === "Budget" && (
          <>
            <header className="page-header">
              <div>
                <span className="date-label">SPEND SMART</span>
                <h1>Budget & Essentials</h1>
                <p>Plan your spending and keep track of essentials.</p>
              </div>
              <Wallet size={30} />
            </header>

            <section className="budget-overview">
              <article className="card budget-main-card">
                <span>Today's Budget</span>
                <h2>₹{budget}</h2>
                <p>
                  Spent: ₹{spent} · {Math.round(percentUsed)}% used
                </p>
                <div
                  className={`budget-progress ${isOverBudget ? "over-budget" : ""}`}
                  role="progressbar"
                  aria-label="Budget used"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(barWidth)}
                >
                  <span style={{ width: `${barWidth}%` }} />
                </div>
                <strong className={isOverBudget ? "over-budget-text" : ""}>
                  {remainingBudget < 0
                    ? `₹${Math.abs(remainingBudget)} over budget`
                    : `₹${remainingBudget} remaining`}
                </strong>
              </article>

              <article className="card">
                <h2>Set Your Budget</h2>
                <label className="field-label" htmlFor="budget-input">
                  Daily budget (₹)
                </label>
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    commitBudget();
                  }}
                >
                  <input
                    id="budget-input"
                    type="number"
                    min="0"
                    value={budgetDraft}
                    onChange={(event) => setBudgetDraft(event.target.value)}
                    onBlur={commitBudget}
                  />
                </form>
              </article>
            </section>

            <section className="card page-card">
              <h2>
                <Plus size={19} /> Quick Add Expense
              </h2>
              <form
                className="add-subject expense-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  addExpense();
                }}
              >
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  inputMode="decimal"
                  value={expense}
                  onChange={(event) => setExpense(event.target.value)}
                  placeholder="Enter expense amount (₹)"
                  aria-label="Expense amount"
                />
                <input
                  type="text"
                  className="expense-description"
                  value={expenseDescription}
                  onChange={(event) => setExpenseDescription(event.target.value)}
                  placeholder="What was it for? (optional)"
                  aria-label="Expense description"
                  maxLength={80}
                />
                <DatePicker value={expenseDate} onChange={setExpenseDate} />
                <button className="add-btn" type="submit">
                  <Plus size={16} /> Add Expense
                </button>
              </form>

              {remainingBudget < 0 && (
                <div className="budget-warning">
                  <span>⚠️</span>
                  <p>You've gone over your budget by ₹{Math.abs(remainingBudget)}.</p>
                </div>
              )}
            </section>

            <section className="card page-card">
              <div className="section-heading-row">
                <h2>
                  <Clock size={19} /> Expense History
                </h2>
                <span className="task-count">
                  {expenses.length} {expenses.length === 1 ? "transaction" : "transactions"}
                </span>
              </div>

              {sortedExpenses.length === 0 && earlierSpending === 0 ? (
                <p className="empty-message">
                  No expenses yet. Add one above and it will show up here.
                </p>
              ) : (
                <div className="expense-list">
                  {sortedExpenses.map((item) => (
                    <div className="expense-row" key={item.id}>
                      <div className="expense-info">
                        <strong>{item.description || "Expense"}</strong>
                        <small>{formatDate(item.date)}</small>
                      </div>
                      <span className="expense-amount">−₹{money(item.amount)}</span>
                      <button
                        className="delete-btn"
                        onClick={() => deleteExpense(item)}
                        aria-label={`Delete expense ${item.description || ""} ₹${money(item.amount)}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}

                  {earlierSpending > 0 && (
                    <div className="expense-row expense-earlier">
                      <div className="expense-info">
                        <strong>Earlier spending</strong>
                        <small>Recorded before expense history was added</small>
                      </div>
                      <span className="expense-amount">−₹{earlierSpending}</span>
                      <span className="expense-spacer" />
                    </div>
                  )}
                </div>
              )}
            </section>

            <section className="card page-card">
              <h2>
                <Backpack size={19} /> Essentials Checklist
              </h2>
              {carry.map((item) => (
                <div className="task-item task-page-row" key={item.id}>
                  <label>
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={() => toggleInList("carry", item.id)}
                    />
                    <span className={item.done ? "completed" : ""}>
                      {item.name}
                    </span>
                  </label>
                </div>
              ))}
              {carry.length === 0 && (
                <p className="empty-message">No essentials yet. Add items on the Tasks page.</p>
              )}
            </section>
          </>
        )}

        {page === "Reminders" && (
          <>
            <header className="page-header">
              <div>
                <span className="date-label">STAY ORGANIZED</span>
                <h1>My Reminders</h1>
                <p>Never miss an important event or deadline.</p>
              </div>
              <Bell size={30} />
            </header>

            <section className="card page-card">
              <h2>{editingReminderId ? "Edit Reminder" : "Add New Reminder"}</h2>

              <form
                className="add-subject reminder-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  saveReminder();
                }}
              >
                <input
                  type="text"
                  value={reminderTitle}
                  onChange={(event) => setReminderTitle(event.target.value)}
                  placeholder="Reminder title"
                  aria-label="Reminder title"
                  maxLength={100}
                  required
                />

                <DatePicker value={reminderDate} onChange={setReminderDate} />

                <input
                  type="time"
                  value={reminderTime}
                  onChange={(event) => setReminderTime(event.target.value)}
                  aria-label="Reminder time"
                  required
                />

                <button className="add-btn" type="submit">
                  <Plus size={16} />
                  {editingReminderId ? "Update Reminder" : "Add Reminder"}
                </button>

                {editingReminderId && (
                  <button
                    type="button"
                    className="delete-btn"
                    onClick={resetReminderForm}
                  >
                    Cancel
                  </button>
                )}
              </form>
            </section>

            <section className="card page-card">
              <h2>Your Reminders ({reminders.length})</h2>

              {sortedReminders.length > 0 ? (
                <div className="task-list">
                  {sortedReminders.map((reminder) => (
                    <div className="task-item task-page-row" key={reminder.id}>
                      <div>
                        <strong>{reminder.title}</strong>
                        <small>{formatReminderDateTime(reminder.dateTime)}</small>
                      </div>

                      <div className="reminder-actions">
                        <button
                          type="button"
                          className="text-link"
                          onClick={() => editReminder(reminder)}
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          className="delete-btn"
                          onClick={() => deleteReminder(reminder.id)}
                          aria-label={`Delete ${reminder.title}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="empty-message">
                  No reminders yet. Add your first reminder above.
                </p>
              )}
            </section>
          </>
        )}

        {page === "Profile" && (
          <>
            <header className="page-header">
              <div>
                <span className="date-label">YOUR ACCOUNT</span>
                <h1>My Profile</h1>
                <p>Manage your account details.</p>
              </div>
              <UserRound size={30} />
            </header>

            <section className="card page-card profile-settings">
              <div className="large-avatar">
                {user.photoURL && !photoError ? (
                  <img
                    decoding="async"
                    src={user.photoURL}
                    alt=""
                    onError={() => setPhotoError(true)}
                  />
                ) : (
                  <UserRound size={32} />
                )}
              </div>

              <div>
                <h2>{userName}</h2>
                <p>{user.email || ""}</p>
              </div>
            </section>

            <section className="card page-card">
              <h2>Account</h2>
              <p>Signed in with Google</p>
              {changeWorkspace && (
                <button
                  className="edit-btn"
                  style={{ marginRight: 10 }}
                  onClick={changeWorkspace}
                >
                  Change workspace
                </button>
              )}
              <button
                className="add-btn"
                onClick={handleLogout}
                disabled={isLoggingOut}
              >
                {isLoggingOut ? "Logging out..." : "Log out"}
              </button>
            </section>
          </>
        )}

        {page === "Settings" && (
          <>
            <header className="page-header">
              <div>
                <span className="date-label">MAKE IT YOURS</span>
                <h1>Settings</h1>
                <p>Customize your College Day Companion.</p>
              </div>
              <Settings size={30} />
            </header>

            <section className="card page-card profile-settings">
              <div className="large-avatar">
                {user.photoURL && !photoError ? (
                  <img
                    decoding="async"
                    src={user.photoURL}
                    alt="Your profile"
                    onError={() => setPhotoError(true)}
                  />
                ) : (
                  <UserRound size={32} />
                )}
              </div>
              <div>
                <h2>{userName}</h2>
                <p>{user.email || ""}</p>
              </div>
            </section>

            <section className="card page-card">
              <h2>Your name</h2>
              <p className="field-hint">
                This is the name shown in the app (for example in your greeting).
                Click your name to change it. It only changes how this app shows
                your name; your Google account name and email are not changed.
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
                    placeholder={user.displayName || "Your name"}
                    aria-label="Username"
                    maxLength={40}
                  />
                  <button className="add-btn" type="submit">
                    <Check size={16} /> Save
                  </button>
                  <button
                    type="button"
                    className="delete-btn"
                    onClick={cancelNameEdit}
                  >
                    Cancel
                  </button>
                  {customName && (
                    <button
                      type="button"
                      className="delete-btn"
                      onClick={() => saveName("")}
                    >
                      Use Google name
                    </button>
                  )}
                </form>
              ) : (
                <button
                  type="button"
                  className="name-display"
                  onClick={startNameEdit}
                  aria-label={`Your name is ${userName}. Click to edit`}
                >
                  <span className="name-display-text">{userName}</span>
                  <span className="name-edit-hint">
                    <Pencil size={14} /> Edit
                  </span>
                </button>
              )}

              <label className="field-label" htmlFor="account-email">
                Google account email (cannot be changed here)
              </label>
              <input id="account-email" value={user.email || ""} readOnly disabled />
            </section>

            <section className="card page-card settings-list">
              <div className="setting-row">
                <div>
                  <Bell size={19} />
                  <span>
                    <strong>Notifications</strong>
                    <small>
                      {pushSupport === "no"
                        ? "Not supported in this browser"
                        : pushPermission === "denied"
                          ? "Blocked in your browser settings"
                          : pushEnabled
                            ? "On for this device: alerts when a reminder is due"
                            : "Get an alert when a reminder is due"}
                    </small>
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={pushEnabled}
                  disabled={
                    pushBusy ||
                    pushSupport !== "yes" ||
                    (pushPermission === "denied" && !pushEnabled)
                  }
                  onChange={(event) => handleToggleNotifications(event.target.checked)}
                  aria-label="Toggle notifications"
                />
              </div>

              <div className="setting-row">
                <div>
                  {darkMode ? <Moon size={19} /> : <Sun size={19} />}
                  <span>
                    <strong>Dark theme</strong>
                    <small>Change the app appearance</small>
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={darkMode}
                  onChange={(event) => setDarkMode(event.target.checked)}
                  aria-label="Toggle dark theme"
                />
              </div>

              <div className="setting-row">
                <div>
                  <Eraser size={19} />
                  <span>
                    <strong>Clear all my data</strong>
                    <small>Permanently delete everything you have saved</small>
                  </span>
                </div>
                <button
                  className="delete-btn"
                  onClick={() => setConfirmClearOpen(true)}
                >
                  Clear
                </button>
              </div>
            </section>
          </>
        )}
      </main>

      {confirmClearOpen && (
        <div
          className="modal-backdrop"
          onClick={() => !isClearing && setConfirmClearOpen(false)}
        >
          <div
            className="modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="clear-title"
            aria-describedby="clear-description"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="clear-title">Delete all your data?</h2>
            <p id="clear-description">
              This will permanently delete your subjects, timetable, tasks,
              checklist, things to carry, budget, expense history, reminders and
              custom username. This cannot be
              undone. Your Google account is not affected.
            </p>

            <div className="modal-actions">
              <button
                className="add-btn"
                onClick={() => setConfirmClearOpen(false)}
                disabled={isClearing}
                autoFocus
              >
                Cancel
              </button>
              <button
                className="delete-btn"
                onClick={handleClearAllData}
                disabled={isClearing}
              >
                {isClearing ? "Deleting..." : "Yes, delete everything"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
