"use server";

import { revalidatePath } from "next/cache";
import { withUserContext } from "@/lib/db/with-user";
import { completionIdSchema, taskIdSchema } from "@/lib/validators/checklists";
import { requireActiveProfile } from "@/server/queries/profile";
import { isPhotoKeyOwnedBy } from "@/lib/storage/photo-rules";
import { toActionError, type ActionResult } from "@/server/actions/errors";

export type CompletionSummary = {
  id: string;
  taskId: string;
  storeDate: string;
  completedAt: string;
};

type CompletionSqlRow = {
  id: string;
  task_id: string;
  store_date: string;
  completed_at: Date;
};

// Records a check-off. The user id, store date, scheduled time and completion time are all
// set by record_completion on the server. The client sends only the task id and note.
export async function markTaskDone(input: unknown): Promise<ActionResult<CompletionSummary>> {
  const parsed = taskIdSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Check the task and try again.",
    };
  }

  try {
    const profile = await requireActiveProfile();
    // The photo key must come from this user's own upload. A key for someone else is rejected.
    const photoPath = parsed.data.photoPath ?? null;
    if (photoPath !== null && !isPhotoKeyOwnedBy(photoPath, profile.id)) {
      return { ok: false, message: "This photo could not be attached. Upload it again." };
    }
    const row = await withUserContext(profile.id, async (client) => {
      const result = await client.query<CompletionSqlRow>(
        `select id, task_id, store_date::text as store_date, completed_at
           from record_completion($1, $2, $3)`,
        [parsed.data.taskId, parsed.data.note ?? null, photoPath],
      );
      return result.rows[0];
    });
    if (!row) return { ok: false, message: "The check-off was not saved. Try again." };

    revalidatePath("/app");
    return {
      ok: true,
      data: {
        id: row.id,
        taskId: row.task_id,
        storeDate: row.store_date,
        completedAt: row.completed_at.toISOString(),
      },
    };
  } catch (error) {
    return toActionError(error, "markTaskDone");
  }
}

// Undoes a check-off. undo_completion enforces the rules: your own check-off within the
// undo window, or any check-off for the owner.
export async function undoCompletion(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = completionIdSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "This check-off could not be found." };
  }

  try {
    const profile = await requireActiveProfile();
    await withUserContext(profile.id, (client) =>
      client.query("select * from undo_completion($1)", [parsed.data.completionId]),
    );
    revalidatePath("/app");
    return { ok: true, data: { id: parsed.data.completionId } };
  } catch (error) {
    return toActionError(error, "undoCompletion");
  }
}
