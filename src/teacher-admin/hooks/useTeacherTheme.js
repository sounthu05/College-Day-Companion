import { useState } from "react";
import { TEACHER_THEME_KEY, readStored, writeStored } from "../utils/teacherStorage";

/**
 * Dark / light theme for Teacher Mode only.
 * Saved on this device under its own key ("cdc-teacher-dark-mode"); it never
 * reads or changes the Student theme ("cdc-dark-mode").
 *
 * Returns [darkMode, setDarkMode].
 */
export default function useTeacherTheme() {
  const [darkMode, setDarkModeState] = useState(() => readStored(TEACHER_THEME_KEY) === "true");

  function setDarkMode(value) {
    const next = Boolean(value);
    setDarkModeState(next);
    writeStored(TEACHER_THEME_KEY, String(next));
  }

  return [darkMode, setDarkMode];
}
