import { useEffect, useState } from "react";

// Current time, refreshed every minute and when the tab becomes visible again,
// so "today" and "tomorrow" stay correct if the page is left open overnight.
export default function useNow(intervalMs = 60 * 1000) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = setInterval(refresh, intervalMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [intervalMs]);

  return now;
}
