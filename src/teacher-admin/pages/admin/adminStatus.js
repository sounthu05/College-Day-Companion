// Display info for the two teacher statuses (UI labels only).
export const STATUS_META = {
  active: {
    label: "Active",
    tone: "green",
    help: "Signed in within the last 30 days.",
  },
  inactive: {
    label: "Inactive",
    tone: "amber",
    help: "No sign-in in the last 30 days, or has never signed in.",
  },
};

export const statusOf = (teacher) => (teacher.active ? "active" : "inactive");

export function formatStamp(iso) {
  const date = new Date(iso);
  if (!iso || Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatDay(iso) {
  const date = new Date(iso);
  if (!iso || Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
