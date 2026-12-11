// Pure display helpers for the admin screens. No database or framework imports here.

export const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

// Turns [1,3,5] into "Mon, Wed, Fri", and the common cases into short phrases.
export function formatDays(days: number[]): string {
  const unique = [...new Set(days)].sort((a, b) => a - b);
  if (unique.length === 7) return "Every day";
  if (unique.length === 5 && [1, 2, 3, 4, 5].every((d) => unique.includes(d))) return "Weekdays";
  return unique.map((d) => DAY_NAMES[d] ?? "").join(", ");
}

// "10:30" or "10:30:00" -> "10:30 AM". Times are store-local, so no timezone is applied.
export function formatTime12(time: string): string {
  const [hourPart = "0", minutePart = "00"] = time.split(":");
  const hour = Number(hourPart);
  const suffix = hour < 12 ? "AM" : "PM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${minutePart.slice(0, 2)} ${suffix}`;
}

const AUDIT_LABELS: Record<string, string> = {
  "employee.approved": "Employee approved",
  "employee.rejected": "Sign-up rejected",
  "employee.deactivated": "Employee deactivated",
  "employee.reactivated": "Employee reactivated",
  "employee.updated": "Employee details changed",
  "checklist.created": "Checklist created",
  "checklist.updated": "Checklist renamed",
  "checklist.enabled": "Checklist turned on",
  "checklist.disabled": "Checklist turned off",
  "task.created": "Task added",
  "task.deleted": "Task deleted",
  "checklist.deleted": "Checklist deleted",
  "task.updated": "Task changed",
  "task.reordered": "Task order changed",
  "settings.updated": "Store settings changed",
  "completion.created": "Task marked done",
  "completion.undone": "Check-off undone",
};

export function auditActionLabel(action: string): string {
  return AUDIT_LABELS[action] ?? action;
}

export function statusLabel(status: "pending" | "active" | "deactivated"): string {
  switch (status) {
    case "pending":
      return "Waiting for approval";
    case "active":
      return "Active";
    case "deactivated":
      return "Deactivated";
  }
}
