import "server-only";
import { withUserContext } from "@/lib/db/with-user";
import type { AuditFilter, EmployeeFilter } from "@/lib/validators/admin";

// Read queries for the admin screens. Each one runs as the signed-in owner, so RLS
// (admin policies) applies. Callers must have checked the role with requireActiveAdmin
// or requireRole("admin") first.

export type StoreSettings = {
  storeName: string;
  timezone: string;
  graceMinutes: number;
  undoMinutes: number;
};

export async function getStoreSettings(userId: string): Promise<StoreSettings> {
  return withUserContext(userId, async (client) => {
    const result = await client.query<{
      store_name: string;
      timezone: string;
      grace_minutes: number;
      undo_minutes: number;
    }>("select store_name, timezone, grace_minutes, undo_minutes from store_settings where id = 1");
    const row = result.rows[0];
    if (!row) throw new Error("Store settings are missing.");
    return {
      storeName: row.store_name,
      timezone: row.timezone,
      graceMinutes: row.grace_minutes,
      undoMinutes: row.undo_minutes,
    };
  });
}

export type EmployeeRow = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: "admin" | "employee";
  status: "pending" | "active" | "deactivated";
  createdAt: string;
};

export async function listEmployees(
  userId: string,
  filter: EmployeeFilter,
): Promise<EmployeeRow[]> {
  const pattern = filter.q === "" ? null : `%${filter.q}%`;
  const status = filter.status === "all" ? null : filter.status;
  return withUserContext(userId, async (client) => {
    const result = await client.query<{
      id: string;
      full_name: string;
      email: string;
      phone: string | null;
      role: "admin" | "employee";
      status: "pending" | "active" | "deactivated";
      created_at: Date;
    }>(
      `select id, full_name, email, phone, role, status, created_at
         from profiles
        where ($1::text is null or full_name ilike $1 or email ilike $1)
          and ($2::text is null or status = $2)
        order by (status = 'pending') desc, full_name
        limit 500`,
      [pattern, status],
    );
    return result.rows.map((r) => ({
      id: r.id,
      fullName: r.full_name,
      email: r.email,
      phone: r.phone,
      role: r.role,
      status: r.status,
      createdAt: r.created_at.toISOString(),
    }));
  });
}

export async function countPendingEmployees(userId: string): Promise<number> {
  return withUserContext(userId, async (client) => {
    const result = await client.query<{ n: number }>(
      "select count(*)::int as n from profiles where status = 'pending'",
    );
    return result.rows[0]?.n ?? 0;
  });
}

export async function getEmployee(userId: string, employeeId: string): Promise<EmployeeRow | null> {
  return withUserContext(userId, async (client) => {
    const result = await client.query<{
      id: string;
      full_name: string;
      email: string;
      phone: string | null;
      role: "admin" | "employee";
      status: "pending" | "active" | "deactivated";
      created_at: Date;
    }>("select id, full_name, email, phone, role, status, created_at from profiles where id = $1", [
      employeeId,
    ]);
    const r = result.rows[0];
    if (!r) return null;
    return {
      id: r.id,
      fullName: r.full_name,
      email: r.email,
      phone: r.phone,
      role: r.role,
      status: r.status,
      createdAt: r.created_at.toISOString(),
    };
  });
}

export type EmployeeCompletion = {
  id: string;
  taskTitle: string;
  scheduledTime: string; // HH:MM, as it was when the check-off was made
  storeDate: string;
  completedAt: string;
  undone: boolean;
};

export async function listEmployeeCompletions(
  userId: string,
  employeeId: string,
  limit = 200,
): Promise<EmployeeCompletion[]> {
  return withUserContext(userId, async (client) => {
    const result = await client.query<{
      id: string;
      task_title_snapshot: string;
      scheduled_time_snapshot: string;
      store_date: string;
      completed_at: Date;
      undone_at: Date | null;
    }>(
      `select id, task_title_snapshot, scheduled_time_snapshot::text as scheduled_time_snapshot,
              store_date::text as store_date, completed_at, undone_at
         from task_completions
        where completed_by = $1
        order by completed_at desc
        limit $2`,
      [employeeId, limit],
    );
    return result.rows.map((r) => ({
      id: r.id,
      taskTitle: r.task_title_snapshot,
      scheduledTime: r.scheduled_time_snapshot.slice(0, 5),
      storeDate: r.store_date,
      completedAt: r.completed_at.toISOString(),
      undone: r.undone_at !== null,
    }));
  });
}

export type AdminTask = {
  id: string;
  checklistId: string;
  title: string;
  description: string | null;
  scheduledTime: string; // HH:MM
  daysOfWeek: number[];
  requiresNote: boolean;
  requiresPhoto: boolean;
  sortOrder: number;
  archived: boolean;
};

export type AdminChecklist = {
  id: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
  tasks: AdminTask[];
};

// Every checklist, with its tasks including archived ones (shown separately in the UI).
export async function listChecklistsWithTasks(userId: string): Promise<AdminChecklist[]> {
  return withUserContext(userId, async (client) => {
    const lists = await client.query<{
      id: string;
      name: string;
      sort_order: number;
      is_active: boolean;
    }>(
      "select id, name, sort_order, is_active from checklists order by sort_order, created_at, id",
    );
    const tasks = await client.query<{
      id: string;
      checklist_id: string;
      title: string;
      description: string | null;
      scheduled_time: string;
      days_of_week: number[];
      requires_note: boolean;
      requires_photo: boolean;
      sort_order: number;
      archived_at: Date | null;
    }>(
      `select id, checklist_id, title, description, scheduled_time::text as scheduled_time,
              days_of_week, requires_note, requires_photo, sort_order, archived_at
         from tasks
        order by sort_order, created_at, id`,
    );

    return lists.rows.map((l) => ({
      id: l.id,
      name: l.name,
      sortOrder: l.sort_order,
      isActive: l.is_active,
      tasks: tasks.rows
        .filter((t) => t.checklist_id === l.id)
        .map((t) => ({
          id: t.id,
          checklistId: t.checklist_id,
          title: t.title,
          description: t.description,
          scheduledTime: t.scheduled_time.slice(0, 5),
          daysOfWeek: t.days_of_week,
          requiresNote: t.requires_note,
          requiresPhoto: t.requires_photo,
          sortOrder: t.sort_order,
          archived: t.archived_at !== null,
        })),
    }));
  });
}

export async function getTask(userId: string, taskId: string): Promise<AdminTask | null> {
  const lists = await listChecklistsWithTasks(userId);
  for (const list of lists) {
    const found = list.tasks.find((t) => t.id === taskId);
    if (found) return found;
  }
  return null;
}

export async function getChecklistName(
  userId: string,
  checklistId: string,
): Promise<string | null> {
  const lists = await listChecklistsWithTasks(userId);
  return lists.find((l) => l.id === checklistId)?.name ?? null;
}

export type AuditRow = {
  id: string;
  createdAt: string;
  actorName: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  details: unknown;
};

export async function listAuditLog(userId: string, filter: AuditFilter): Promise<AuditRow[]> {
  const entity = filter.entity === "all" ? null : filter.entity;
  return withUserContext(userId, async (client) => {
    const result = await client.query<{
      id: string;
      created_at: Date;
      actor_name: string | null;
      action: string;
      entity: string;
      entity_id: string | null;
      details: unknown;
    }>(
      `select a.id::text as id, a.created_at, p.full_name as actor_name,
              a.action, a.entity, a.entity_id, a.details
         from audit_log a
         left join profiles p on p.id = a.actor_id
        where ($1::text is null or a.entity = $1)
          and ($2::date is null or (a.created_at at time zone (select timezone from store_settings where id = 1))::date >= $2::date)
          and ($3::date is null or (a.created_at at time zone (select timezone from store_settings where id = 1))::date <= $3::date)
        order by a.created_at desc, a.id desc
        limit 300`,
      [entity, filter.from ?? null, filter.to ?? null],
    );
    return result.rows.map((r) => ({
      id: r.id,
      createdAt: r.created_at.toISOString(),
      actorName: r.actor_name,
      action: r.action,
      entity: r.entity,
      entityId: r.entity_id,
      details: r.details,
    }));
  });
}
