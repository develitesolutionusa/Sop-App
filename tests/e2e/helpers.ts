import { randomUUID } from "node:crypto";
import pg from "pg";

export const STRONG_PASSWORD = "Sop-Test-2026";

// Each test gets its own address, so runs never share accounts.
export function uniqueEmail(): string {
  return `e2e-${randomUUID()}@example.com`;
}

// Changes a profile through the owner connection. Test-only: the app itself approves
// users through the admin path (set_profile_status), which these tests do not exercise.
export async function setProfileStatus(
  email: string,
  status: "active" | "deactivated" | "pending",
): Promise<void> {
  const url = process.env.DATABASE_MIGRATE_URL;
  if (!url) throw new Error("DATABASE_MIGRATE_URL is needed for E2E status changes.");
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query(
      "update profiles set status = $2, approved_at = case when $2 = 'active' then now() else approved_at end where email = $1",
      [email, status],
    );
  } finally {
    await client.end();
  }
}
