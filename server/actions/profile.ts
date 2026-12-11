"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getAuth } from "@/lib/auth";
import { withUserContext } from "@/lib/db/with-user";
import { changePasswordSchema, profileUpdateSchema } from "@/lib/validators/checklists";
import { requireActiveProfile } from "@/server/queries/profile";
import { toActionError, type ActionResult } from "@/server/actions/errors";

// Changes the signed-in user's own name and phone. The database grant allows only these
// two columns, so role and status cannot be changed from here.
export async function updateProfile(input: unknown): Promise<ActionResult<{ fullName: string }>> {
  const parsed = profileUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Check the details and try again.",
    };
  }

  try {
    const profile = await requireActiveProfile();
    await withUserContext(profile.id, (client) =>
      client.query("update profiles set full_name = $2, phone = $3 where id = $1", [
        profile.id,
        parsed.data.fullName,
        parsed.data.phone,
      ]),
    );
    revalidatePath("/app/profile");
    return { ok: true, data: { fullName: parsed.data.fullName } };
  } catch (error) {
    return toActionError(error, "updateProfile");
  }
}

// Changes the password through Better Auth, which checks the current password and
// signs out other sessions.
export async function changePassword(input: unknown): Promise<ActionResult<null>> {
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Check the passwords and try again.",
    };
  }

  try {
    await requireActiveProfile();
    await getAuth().api.changePassword({
      body: {
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
        revokeOtherSessions: true,
      },
      headers: await headers(),
    });
    return { ok: true, data: null };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/invalid password/i.test(message)) {
      return { ok: false, message: "Your current password is not right." };
    }
    return toActionError(error, "changePassword");
  }
}
