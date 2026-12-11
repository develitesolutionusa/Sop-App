import "server-only";
import { withUserContext } from "@/lib/db/with-user";
import { computeTaskStatus, type TaskStatus } from "@/lib/time";

export type HistoryRow = {
  id: string;
  storeDate: string;
  taskTitle: string;
  scheduledTime: string;
  completedAt: string;
  status: TaskStatus;
  minutesLate: number;
  note: string | null;
  undone: boolean;
  timezone: string;
};

type HistorySqlRow = {
  id: string;
  store_date: string;
  task_title_snapshot: string;
  scheduled_time_snapshot: string;
  completed_at: Date;
  note: string | null;
  undone_at: Date | null;
  timezone: string;
  grace_minutes: number;
};

const HISTORY_LIMIT = 500;

// Lists the signed-in user's own check-offs in a date range. RLS limits the rows to the user.
// Status is computed on the server with the store timezone and grace period.
export async function getMyHistory(
  userId: string,
  range: { from: string; to: string },
): Promise<HistoryRow[]> {
  const now = new Date();
  return withUserContext(userId, async (client) => {
    const rows = (
      await client.query<HistorySqlRow>(
        `select c.id, c.store_date::text as store_date, c.task_title_snapshot,
                c.scheduled_time_snapshot::text as scheduled_time_snapshot, c.completed_at,
                c.note, c.undone_at, s.timezone, s.grace_minutes
           from task_completions c
           cross join store_settings s
          where s.id = 1
            and c.completed_by = $1
            and c.store_date between $2 and $3
          order by c.completed_at desc
          limit ${HISTORY_LIMIT}`,
        [userId, range.from, range.to],
      )
    ).rows;

    const today = (await client.query<{ today: string }>("select store_today()::text as today")).rows[0]
      ?.today;
    if (!today) throw new Error("Could not read the store clock.");

    return rows.map((row) => {
      const undone = row.undone_at !== null;
      const result = computeTaskStatus({
        storeDate: row.store_date,
        scheduledTime: row.scheduled_time_snapshot,
        storeTimezone: row.timezone,
        graceMinutes: row.grace_minutes,
        now,
        todayStoreDate: today,
        completedAt: row.completed_at,
      });
      return {
        id: row.id,
        storeDate: row.store_date,
        taskTitle: row.task_title_snapshot,
        scheduledTime: row.scheduled_time_snapshot.slice(0, 5),
        completedAt: row.completed_at.toISOString(),
        status: result.status,
        minutesLate: result.minutesLate,
        note: row.note,
        undone,
        timezone: row.timezone,
      };
    });
  });
}
