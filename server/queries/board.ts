import "server-only";
import { withUserContext } from "@/lib/db/with-user";
import { computeTaskStatus, type TaskStatus } from "@/lib/time";

export type BoardTask = {
  id: string;
  title: string;
  description: string | null;
  scheduledTime: string; // "HH:MM"
  requiresNote: boolean;
  requiresPhoto: boolean;
  status: TaskStatus;
  minutesLate: number;
  completion: {
    id: string;
    completedByName: string;
    completedById: string;
    completedAt: string; // ISO, server time
  } | null;
};

export type BoardChecklist = {
  id: string;
  name: string;
  tasks: BoardTask[];
};

export type TodayBoard = {
  storeDate: string;
  storeName: string;
  timezone: string;
  undoMinutes: number;
  checklists: BoardChecklist[];
};

type SettingsRow = {
  store_name: string;
  timezone: string;
  grace_minutes: number;
  undo_minutes: number;
};

type ClockRow = { today: string; dow: number };

type ChecklistRow = { id: string; name: string };

type TaskRow = {
  id: string;
  checklist_id: string;
  title: string;
  description: string | null;
  scheduled_time: string;
  requires_note: boolean;
  requires_photo: boolean;
};

type CompletionRow = {
  id: string;
  task_id: string;
  completed_by: string;
  completed_by_name: string;
  completed_at: Date;
};

// Builds today's board for the signed-in user. The store date and weekday come from the
// database, so the device clock and timezone are never used.
export async function getTodayBoard(userId: string): Promise<TodayBoard> {
  const now = new Date();
  return withUserContext(userId, async (client) => {
    const settings = (
      await client.query<SettingsRow>(
        "select store_name, timezone, grace_minutes, undo_minutes from store_settings where id = 1",
      )
    ).rows[0];
    if (!settings) throw new Error("Store settings are missing.");

    const clock = (
      await client.query<ClockRow>(
        "select store_today()::text as today, extract(dow from store_now())::int as dow",
      )
    ).rows[0];
    if (!clock) throw new Error("Could not read the store clock.");

    const checklists = (
      await client.query<ChecklistRow>(
        "select id, name from checklists where is_active order by sort_order, name",
      )
    ).rows;

    const tasks = (
      await client.query<TaskRow>(
        `select id, checklist_id, title, description, scheduled_time::text as scheduled_time,
                requires_note, requires_photo
           from tasks
          where archived_at is null and $1 = any (days_of_week)
          order by scheduled_time, sort_order, title`,
        [clock.dow],
      )
    ).rows;

    const completions = (await client.query<CompletionRow>("select * from list_todays_completions()"))
      .rows;
    const completionByTask = new Map(completions.map((c) => [c.task_id, c]));

    return {
      storeDate: clock.today,
      storeName: settings.store_name,
      timezone: settings.timezone,
      undoMinutes: settings.undo_minutes,
      checklists: checklists.map((checklist) => ({
        id: checklist.id,
        name: checklist.name,
        tasks: tasks
          .filter((task) => task.checklist_id === checklist.id)
          .map((task) => {
            const done = completionByTask.get(task.id) ?? null;
            const result = computeTaskStatus({
              storeDate: clock.today,
              scheduledTime: task.scheduled_time,
              storeTimezone: settings.timezone,
              graceMinutes: settings.grace_minutes,
              now,
              todayStoreDate: clock.today,
              completedAt: done ? done.completed_at : null,
            });
            return {
              id: task.id,
              title: task.title,
              description: task.description,
              scheduledTime: task.scheduled_time.slice(0, 5),
              requiresNote: task.requires_note,
              requiresPhoto: task.requires_photo,
              status: result.status,
              minutesLate: result.minutesLate,
              completion: done
                ? {
                    id: done.id,
                    completedById: done.completed_by,
                    completedByName: done.completed_by_name,
                    completedAt: done.completed_at.toISOString(),
                  }
                : null,
            };
          }),
      })),
    };
  });
}

// The store's current local date, from the database. Used for default date ranges.
export async function getStoreToday(userId: string): Promise<string> {
  return withUserContext(userId, async (client) => {
    const row = (await client.query<{ today: string }>("select store_today()::text as today")).rows[0];
    if (!row) throw new Error("Could not read the store clock.");
    return row.today;
  });
}
