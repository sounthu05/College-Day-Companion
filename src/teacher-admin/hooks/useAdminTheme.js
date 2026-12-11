import { useState } from "react";
import { ADMIN_THEME_KEY, readStored, writeStored } from "../utils/teacherStorage";

/**
 * Dark / light theme for Admin Mode only.
 * Saved on this device under its own key ("cdc-admin-dark-mode"); it never
 * reads or changes the Student or Teacher theme.
 *
 * Returns [darkMode, setDarkMode].
 */
export default function useAdminTheme() {
  const [darkMode, setDarkModeState] = useState(() => readStored(ADMIN_THEME_KEY) === "true");

  function setDarkMode(value) {
    const next = Boolean(value);
    setDarkModeState(next);
    writeStored(ADMIN_THEME_KEY, String(next));
  }

  return [darkMode, setDarkMode];
}
