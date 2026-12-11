"use server";

import { revalidatePath } from "next/cache";
import { withUserContext } from "@/lib/db/with-user";
import { employeeActionSchema, employeeUpdateSchema } from "@/lib/validators/admin";
import { requireActiveAdmin } from "@/server/queries/profile";
import { toActionError, type ActionResult } from "@/server/actions/errors";

const ACTION_TO_STATUS = {
  approve: "active",
  reject: "deactivated",
  deactivate: "deactivated",
  reactivate: "active",
} as const;

const DONE_MESSAGE = {
  approve: "Employee approved. They can sign in now.",
  reject: "Sign-up rejected.",
  deactivate: "Employee deactivated.",
  reactivate: "Employee reactivated.",
} as const;

// Approves, rejects, deactivates or reactivates an employee. set_profile_status checks the
// caller, refuses to deactivate the owner, and writes the audit row.
export async function changeEmployeeStatus(
  input: unknown,
): Promise<ActionResult<{ message: string }>> {
  const parsed = employeeActionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Check the request and try again.",
    };
  }

  try {
    const admin = await requireActiveAdmin();
    const status = ACTION_TO_STATUS[parsed.data.action];
    await withUserContext(admin.id, (client) =>
      client.query("select * from set_profile_status($1, $2)", [parsed.data.userId, status]),
    );
    revalidatePath("/admin", "layout");
    return { ok: true, data: { message: DONE_MESSAGE[parsed.data.action] } };
  } catch (error) {
    return toActionError(error, "changeEmployeeStatus");
  }
}

// Edits an employee's name and phone. Email and role are not part of this form. The
// profiles_audit trigger writes the audit row.
export async function updateEmployee(input: unknown): Promise<ActionResult<{ fullName: string }>> {
  const parsed = employeeUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Check the details and try again.",
    };
  }

  try {
    const admin = await requireActiveAdmin();
    const result = await withUserContext(admin.id, (client) =>
      client.query("update profiles set full_name = $2, phone = $3 where id = $1", [
        parsed.data.userId,
        parsed.data.fullName,
        parsed.data.phone,
      ]),
    );
    if (result.rowCount !== 1) {
      return { ok: false, message: "This employee could not be found." };
    }
    revalidatePath("/admin", "layout");
    return { ok: true, data: { fullName: parsed.data.fullName } };
  } catch (error) {
    return toActionError(error, "updateEmployee");
  }
}
