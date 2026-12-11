import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Backpack, ChevronDown, ChevronLeft, ChevronRight, Menu, X } from "lucide-react";
import { ToastContext } from "./ToastContext";
import Avatar from "./Avatar";

// Same breakpoint as the phone layout in your App.css.
const MOBILE_QUERY = "(max-width: 650px)";

const WARN_PATTERN = /unable|denied|failed|could not|already|enter |please|invalid|choose|not valid/i;

/**
 * Layout used by BOTH Teacher Mode and Admin Mode.
 * It uses your existing CSS classes (.app-layout, .sidebar, .sidebar-nav,
 * .mobile-topbar, .drawer-backdrop, .custom-notification ...), so it looks and
 * behaves like the student sidebar: collapse button on desktop, slide-in
 * drawer on phones.
 *
 * props
 *   modeLabel       "Teacher Mode" | "Admin Mode"
 *   navigation      items: { id, label, icon }  or a collapsible group:
 *                   { label, children: [{ id, label, icon }] }
 *   page            id of the active page
 *   onNavigate      (id) => void
 *   profile         { name, email, photoURL }
 *   onProfileClick  opens the account page (the sidebar profile is clickable)
 *   darkMode        adds your existing .dark-mode class
 */
export default function AppShell({
  modeLabel,
  tagline = "Plan · Organize · Make it Happen",
  navigation,
  page,
  onNavigate,
  profile,
  onProfileClick,
  darkMode = false,
  children,
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [closedGroups, setClosedGroups] = useState({}); // { "Plan": true } = folded
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== "undefined" && window.matchMedia(MOBILE_QUERY).matches
  );
  const [toast, setToast] = useState(null); // { id, message, tone }

  const menuButtonRef = useRef(null);
  const closeButtonRef = useRef(null);
  const drawerWasOpenRef = useRef(false);

  // ---- toasts -------------------------------------------------------------
  const notify = useCallback((message, tone) => {
    setToast({
      id: `${Date.now()}-${Math.random()}`,
      message,
      tone: tone || (WARN_PATTERN.test(message) ? "warn" : "success"),
    });
  }, []);
  const toastApi = useMemo(() => ({ notify }), [notify]);

  useEffect(() => {
    if (!toast) return undefined;
    const ms = toast.tone === "success" ? 2200 : toast.tone === "reminder" ? 10000 : 3800;
    const timer = setTimeout(() => setToast(null), ms);
    return () => clearTimeout(timer);
  }, [toast]);

  // ---- phone drawer -------------------------------------------------------
  useEffect(() => {
    const query = window.matchMedia(MOBILE_QUERY);
    const onChange = (event) => {
      setIsMobile(event.matches);
      if (!event.matches) setMobileNavOpen(false);
    };
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!mobileNavOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setMobileNavOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    closeButtonRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileNavOpen]);

  useEffect(() => {
    if (drawerWasOpenRef.current && !mobileNavOpen) menuButtonRef.current?.focus();
    drawerWasOpenRef.current = mobileNavOpen;
  }, [mobileNavOpen]);

  function goTo(id, options) {
    onNavigate(id, options);
    setToast(null);
    setMobileNavOpen(false);
    window.scrollTo(0, 0);
  }

  const isCollapsed = collapsed && !isMobile;
  const activate = (action) => (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      action();
    }
  };

  function renderItem({ id, label, icon: Icon }, nested = false) {
    return (
      <p
        key={id}
        role="button"
        tabIndex={0}
        className={`${page === id ? "active" : ""} ${nested ? "ta-nav-child" : ""}`}
        aria-current={page === id ? "page" : undefined}
        title={isCollapsed ? label : ""}
        onClick={() => goTo(id)}
        onKeyDown={activate(() => goTo(id))}
      >
        <Icon size={18} />
        <span>{label}</span>
      </p>
    );
  }

  function renderGroup(group) {
    const hasActive = group.children.some((child) => child.id === page);

    // The icon-only sidebar has no room for group titles: show the pages flat.
    if (isCollapsed) return group.children.map((child) => renderItem(child));

    const open = !closedGroups[group.label];
    const bodyId = `ta-group-${group.label.replace(/\W+/g, "-").toLowerCase()}`;
    const toggle = () => setClosedGroups((old) => ({ ...old, [group.label]: open }));

    return (
      <div className="ta-nav-group" key={group.label}>
        <p
          role="button"
          tabIndex={0}
          className={`ta-nav-group-title ${hasActive && !open ? "has-active" : ""}`}
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={toggle}
          onKeyDown={activate(toggle)}
        >
          <span>{group.label}</span>
          <ChevronDown size={15} className={open ? "" : "ta-chevron-folded"} />
        </p>
        {open && (
          <div id={bodyId} className="ta-nav-children">
            {group.children.map((child) => renderItem(child, true))}
          </div>
        )}
      </div>
    );
  }

  return (
    <ToastContext.Provider value={toastApi}>
      <div className={`app-layout ta-shell ${darkMode ? "dark-mode" : ""}`}>
        {/* Phones only: top bar with the menu button. */}
        <header className="mobile-topbar">
          <button
            ref={menuButtonRef}
            type="button"
            className="menu-button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={mobileNavOpen}
            aria-controls="ta-sidebar"
          >
            <Menu size={20} />
          </button>
          <div className="brand">
            <div className="brand-icon">
              <Backpack size={19} />
            </div>
            <span className="brand-name">
              College Day Companion
              <small className="ta-brand-sub">{modeLabel}</small>
            </span>
          </div>
        </header>

        <div
          className={`drawer-backdrop ${mobileNavOpen ? "visible" : ""}`}
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />

        <aside
          id="ta-sidebar"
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
              type="button"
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

          <p className="sidebar-tagline">{tagline}</p>
          <span className="ta-mode-pill">{modeLabel}</span>

          <nav className="sidebar-nav" aria-label={`${modeLabel} navigation`}>
            {navigation.map((item) => (item.children ? renderGroup(item) : renderItem(item)))}
          </nav>

          <div className="sidebar-profile">
            <button
              type="button"
              className="profile-avatar"
              onClick={() => onProfileClick?.()}
              aria-label="Open account and settings"
            >
              <Avatar key={profile?.photoURL || ""} src={profile?.photoURL} name={profile?.name} />
            </button>
            <div
              className="profile-details ta-profile-link"
              role="button"
              tabIndex={0}
              onClick={() => onProfileClick?.()}
              onKeyDown={activate(() => onProfileClick?.())}
            >
              <strong>{profile?.name}</strong>
              <small>{profile?.email}</small>
            </div>
          </div>
        </aside>

        <main className="main-content">
          {toast && (
            <div
              className={`custom-notification toast-${toast.tone}`}
              role="status"
              aria-live="polite"
            >
              <span className="notification-icon">
                {toast.tone === "success" ? "✓" : toast.tone === "reminder" ? "⏰" : "!"}
              </span>
              <p>{toast.message}</p>
              <button
                type="button"
                className="notification-close"
                onClick={() => setToast(null)}
                aria-label="Close notification"
              >
                ×
              </button>
            </div>
          )}

          {children}
        </main>
      </div>
    </ToastContext.Provider>
  );
}
