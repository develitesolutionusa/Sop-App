"use server";

import { revalidatePath } from "next/cache";
import { withUserContext } from "@/lib/db/with-user";
import { settingsSchema } from "@/lib/validators/admin";
import { requireActiveAdmin } from "@/server/queries/profile";
import { toActionError, type ActionResult } from "@/server/actions/errors";

// Saves the store settings. The settings_audit trigger writes the audit row. Changing the
// timezone moves "today" for the whole store, so every page is revalidated.
export async function updateSettings(input: unknown): Promise<ActionResult<null>> {
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Check the settings and try again.",
    };
  }

  try {
    const admin = await requireActiveAdmin();
    await withUserContext(admin.id, (client) =>
      client.query(
        `update store_settings
            set store_name = $1, timezone = $2, grace_minutes = $3, undo_minutes = $4,
                updated_at = now()
          where id = 1`,
        [
          parsed.data.storeName,
          parsed.data.timezone,
          parsed.data.graceMinutes,
          parsed.data.undoMinutes,
        ],
      ),
    );
    revalidatePath("/", "layout");
    return { ok: true, data: null };
  } catch (error) {
    return toActionError(error, "updateSettings");
  }
}
