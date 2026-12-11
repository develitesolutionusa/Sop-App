"use server";

import { revalidatePath } from "next/cache";
import { withUserContext } from "@/lib/db/with-user";
import {
  checklistIdOnlySchema,
  createChecklistSchema,
  createTaskSchema,
  moveSchema,
  taskIdOnlySchema,
  updateChecklistSchema,
  updateTaskSchema,
} from "@/lib/validators/admin";
import { requireActiveAdmin } from "@/server/queries/profile";
import { toActionError, type ActionResult } from "@/server/actions/errors";

// Every change here runs as the signed-in owner (RLS allows admins only). Each row change
// is audited by a trigger, and past check-offs keep their own snapshot of the task.

function firstIssue(issues: { message: string }[], fallback: string): string {
  return issues[0]?.message ?? fallback;
}

function notFound(message: string): ActionResult<never> {
  return { ok: false, message };
}

function revalidateAdminPaths(): void {
  revalidatePath("/admin", "layout");
  revalidatePath("/app");
}

export async function createChecklist(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = createChecklistSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, message: firstIssue(parsed.error.issues, "Check the name.") };

  try {
    const admin = await requireActiveAdmin();
    const row = await withUserContext(admin.id, async (client) => {
      const result = await client.query<{ id: string }>(
        `insert into checklists (name, sort_order)
         values ($1, coalesce((select max(sort_order) from checklists), 0) + 10)
         returning id`,
        [parsed.data.name],
      );
      return result.rows[0];
    });
    if (!row) return notFound("The checklist was not saved. Try again.");
    revalidateAdminPaths();
    return { ok: true, data: { id: row.id } };
  } catch (error) {
    return toActionError(error, "createChecklist");
  }
}

export async function updateChecklist(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = updateChecklistSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, message: firstIssue(parsed.error.issues, "Check the checklist.") };

  try {
    const admin = await requireActiveAdmin();
    const result = await withUserContext(admin.id, (client) =>
      client.query("update checklists set name = $2, is_active = $3 where id = $1", [
        parsed.data.checklistId,
        parsed.data.name,
        parsed.data.isActive,
      ]),
    );
    if (result.rowCount !== 1) return notFound("This checklist could not be found.");
    revalidateAdminPaths();
    return { ok: true, data: { id: parsed.data.checklistId } };
  } catch (error) {
    return toActionError(error, "updateChecklist");
  }
}

// Deletes a checklist and its tasks. Refused by the database when any task has a check-off.
export async function deleteChecklist(input: unknown): Promise<ActionResult<null>> {
  const parsed = checklistIdOnlySchema.safeParse(input);
  if (!parsed.success) return notFound("This checklist could not be found.");

  try {
    const admin = await requireActiveAdmin();
    await withUserContext(admin.id, (client) =>
      client.query("select delete_checklist($1)", [parsed.data.checklistId]),
    );
    revalidateAdminPaths();
    return { ok: true, data: null };
  } catch (error) {
    return toActionError(error, "deleteChecklist");
  }
}

export async function moveChecklist(input: unknown): Promise<ActionResult<null>> {
  const parsed = moveSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Choose a checklist to move." };

  try {
    const admin = await requireActiveAdmin();
    await withUserContext(admin.id, (client) =>
      client.query("select move_checklist($1, $2)", [parsed.data.id, parsed.data.direction]),
    );
    revalidateAdminPaths();
    return { ok: true, data: null };
  } catch (error) {
    return toActionError(error, "moveChecklist");
  }
}

export async function createTask(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = createTaskSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, message: firstIssue(parsed.error.issues, "Check the task.") };

  try {
    const admin = await requireActiveAdmin();
    const row = await withUserContext(admin.id, async (client) => {
      const result = await client.query<{ id: string }>(
        `insert into tasks (
           checklist_id, title, description, scheduled_time, days_of_week,
           requires_note, requires_photo, sort_order
         )
         values (
           $1, $2, $3, $4, $5, $6, $7,
           coalesce((select max(sort_order) from tasks where checklist_id = $1), 0) + 10
         )
         returning id`,
        [
          parsed.data.checklistId,
          parsed.data.title,
          parsed.data.description,
          parsed.data.scheduledTime,
          parsed.data.daysOfWeek,
          parsed.data.requiresNote,
          parsed.data.requiresPhoto,
        ],
      );
      return result.rows[0];
    });
    if (!row) return notFound("The task was not saved. Try again.");
    revalidateAdminPaths();
    return { ok: true, data: { id: row.id } };
  } catch (error) {
    return toActionError(error, "createTask");
  }
}

// Editing a task changes only the task itself. Past check-offs keep the time and title they
// were made with (see record_completion), so earlier reports do not change.
export async function updateTask(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = updateTaskSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, message: firstIssue(parsed.error.issues, "Check the task.") };

  try {
    const admin = await requireActiveAdmin();
    const result = await withUserContext(admin.id, (client) =>
      client.query(
        `update tasks
            set title = $2, description = $3, scheduled_time = $4, days_of_week = $5,
                requires_note = $6, requires_photo = $7, updated_at = now()
          where id = $1`,
        [
          parsed.data.taskId,
          parsed.data.title,
          parsed.data.description,
          parsed.data.scheduledTime,
          parsed.data.daysOfWeek,
          parsed.data.requiresNote,
          parsed.data.requiresPhoto,
        ],
      ),
    );
    if (result.rowCount !== 1) return notFound("This task could not be found.");
    revalidateAdminPaths();
    return { ok: true, data: { id: parsed.data.taskId } };
  } catch (error) {
    return toActionError(error, "updateTask");
  }
}

// Deletes a task. Refused by the database when it has a check-off.
export async function deleteTask(input: unknown): Promise<ActionResult<null>> {
  const parsed = taskIdOnlySchema.safeParse(input);
  if (!parsed.success) return notFound("This task could not be found.");

  try {
    const admin = await requireActiveAdmin();
    await withUserContext(admin.id, (client) =>
      client.query("select delete_task($1)", [parsed.data.taskId]),
    );
    revalidateAdminPaths();
    return { ok: true, data: null };
  } catch (error) {
    return toActionError(error, "deleteTask");
  }
}

export async function moveTask(input: unknown): Promise<ActionResult<null>> {
  const parsed = moveSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Choose a task to move." };

  try {
    const admin = await requireActiveAdmin();
    await withUserContext(admin.id, (client) =>
      client.query("select move_task($1, $2)", [parsed.data.id, parsed.data.direction]),
    );
    revalidateAdminPaths();
    return { ok: true, data: null };
  } catch (error) {
    return toActionError(error, "moveTask");
  }
}
