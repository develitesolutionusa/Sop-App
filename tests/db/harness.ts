// Shared helpers for the database tests. Each test runs in a transaction that is rolled
// back, so the Neon database is left unchanged.
import { Pool, type PoolClient } from "@neondatabase/serverless";

// Tests switch roles and write fixtures as the owner, so they use the owner connection.
export const databaseUrl = process.env.DATABASE_MIGRATE_URL ?? process.env.DATABASE_URL;
export const pool = databaseUrl ? new Pool({ connectionString: databaseUrl }) : null;

export async function inTransaction(fn: (c: PoolClient) => Promise<void>): Promise<void> {
  if (!pool) throw new Error("DATABASE_URL is not set");
  const c = await pool.connect();
  try {
    await c.query("begin");
    await fn(c);
  } finally {
    await c.query("rollback");
    c.release();
  }
}

// Switch to the app role and set the signed-in user, as the server does per request.
export async function asUser(c: PoolClient, userId: string): Promise<void> {
  await c.query("set local role app_user");
  await c.query("select set_config('app.user_id', $1, true)", [userId]);
}

export async function asOwner(c: PoolClient): Promise<void> {
  await c.query("reset role");
}

// profiles.id references Better Auth's "user" table (migration 0006), so each test user
// needs an auth row first.
export async function seedAuthUsers(c: PoolClient, users: [string, string][]): Promise<void> {
  for (const [id, email] of users) {
    await c.query(
      'insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") values ($1, $2, $3, true, now(), now())',
      [id, id, email],
    );
  }
}

// Runs a statement that may fail, without aborting the surrounding transaction.
export type Attempt =
  | { ok: true; rowCount: number; rows: Record<string, unknown>[] }
  | { ok: false; code?: string; message: string };

export async function attempt(
  c: PoolClient,
  sql: string,
  params: unknown[] = [],
): Promise<Attempt> {
  await c.query("savepoint attempt");
  try {
    const result = await c.query(sql, params);
    await c.query("release savepoint attempt");
    return { ok: true, rowCount: result.rowCount ?? 0, rows: result.rows };
  } catch (error) {
    await c.query("rollback to savepoint attempt");
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? String(error.code)
        : undefined;
    return { ok: false, code, message: error instanceof Error ? error.message : String(error) };
  }
}
