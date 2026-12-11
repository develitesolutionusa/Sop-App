import { fromZonedTime } from "date-fns-tz";

// Pure status logic for checklist tasks. Every calculation uses the store timezone,
// never the device timezone. Inputs come from the database (store_date, scheduled time,
// grace minutes, store timezone) so the rules are the same on every tablet.

export type TaskStatus = "on_time" | "late" | "missed" | "pending";

export type StatusInput = {
  storeDate: string; // "YYYY-MM-DD", the store's local date of the task
  scheduledTime: string; // "HH:MM" or "HH:MM:SS", local store time
  storeTimezone: string; // IANA name, e.g. "America/Chicago"
  graceMinutes: number;
  now: Date; // server instant
  todayStoreDate: string; // the store's current local date, from the database
  completedAt: Date | null; // server instant of the check-off, or null if not done
};

export type TaskStatusResult = {
  status: TaskStatus;
  scheduledAt: Date;
  deadline: Date;
  minutesLate: number; // whole minutes after the scheduled time; 0 when not late
};

const MS_PER_MINUTE = 60_000;

// Converts a store-local date and time to the exact instant it happens.
export function storeLocalToInstant(storeDate: string, time: string, timezone: string): Date {
  const hhmm = time.length === 5 ? `${time}:00` : time;
  return fromZonedTime(`${storeDate}T${hhmm}`, timezone);
}

// Returns the status of one task instance. Rules:
// - Completed within grace of the scheduled time: on time. Completed later: late.
// - Not completed and the grace period has passed (or the store day is over): missed.
// - Otherwise: pending.
export function computeTaskStatus(input: StatusInput): TaskStatusResult {
  const scheduledAt = storeLocalToInstant(
    input.storeDate,
    input.scheduledTime,
    input.storeTimezone,
  );
  const deadline = new Date(scheduledAt.getTime() + input.graceMinutes * MS_PER_MINUTE);

  if (input.completedAt) {
    const late = input.completedAt.getTime() > deadline.getTime();
    const minutesLate = Math.max(
      0,
      Math.floor((input.completedAt.getTime() - scheduledAt.getTime()) / MS_PER_MINUTE),
    );
    return { status: late ? "late" : "on_time", scheduledAt, deadline, minutesLate };
  }

  const dayOver = input.storeDate < input.todayStoreDate;
  const graceOver =
    input.storeDate === input.todayStoreDate && input.now.getTime() > deadline.getTime();
  return {
    status: dayOver || graceOver ? "missed" : "pending",
    scheduledAt,
    deadline,
    minutesLate: 0,
  };
}

// Human label for a status. Status is always shown with text, never color alone.
export function statusLabel(status: TaskStatus): string {
  switch (status) {
    case "on_time":
      return "On time";
    case "late":
      return "Late";
    case "missed":
      return "Missed";
    case "pending":
      return "To do";
  }
}
