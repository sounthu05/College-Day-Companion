/* College Day Companion – push service worker.
 *
 * It handles ONLY data messages of type "reminder" sent by the Cloud Function
 * when a user-created reminder becomes due. Nothing else is ever displayed.
 *
 * It deliberately uses the standard Push API instead of importing the Firebase
 * SDK, so it has no version coupling with the app bundle.
 *
 * For every valid push it
 *   1. tells every VISIBLE app window to show the in-app toast, and
 *   2. ALWAYS shows a system notification (Windows / Android / macOS),
 *      whether the app is visible, in another tab, minimised or closed.
 * One `tag` per reminder means the same reminder can never stack up twice.
 */

// Works whether the app is hosted at "/" or in a sub-folder (e.g. GitHub Pages).
const SCOPE = self.registration.scope;
const scoped = (path) => new URL(path, SCOPE).href;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

function readPayload(event) {
  if (!event.data) return null;
  let json;
  try {
    json = event.data.json();
  } catch {
    return null;
  }
  // FCM wraps custom data in `data`; fall back to the root for other shapes.
  const data = json && (json.data || json);
  return data && data.type === "reminder" ? data : null;
}

async function handleReminderPush(data) {
  const windows = await self.clients.matchAll({
    type: "window",
    includeUncontrolled: true,
  });

  // In-app toast for windows the user can currently see.
  windows
    .filter((client) => client.visibilityState === "visible")
    .forEach((client) => client.postMessage({ type: "cdc-reminder", data }));

  // System notification, always. Same tag => the same reminder replaces itself
  // instead of showing twice.
  await self.registration.showNotification(data.title || "Reminder", {
    body: data.body || "",
    tag: `reminder-${data.reminderId}`,
    icon: scoped("notification-icon.png"),
    badge: scoped("notification-icon.png"),
    data: { reminderId: data.reminderId },
    requireInteraction: false,
  });
}

// Exactly ONE push listener.
self.addEventListener("push", (event) => {
  const data = readPayload(event);
  if (!data) return; // never show anything we did not send

  event.waitUntil(handleReminderPush(data));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      // Prefer a window of this app (inside our scope), visible ones first.
      const ours = windows.filter((client) => client.url.startsWith(SCOPE));
      const existing =
        ours.find((client) => client.visibilityState === "visible") || ours[0];

      if (existing) {
        try {
          await existing.focus();
        } catch {
          // focus() can be refused; the message below still opens the page
        }
        existing.postMessage({ type: "cdc-open-reminders" });
      } else {
        await self.clients.openWindow(SCOPE);
      }
    })()
  );
});
