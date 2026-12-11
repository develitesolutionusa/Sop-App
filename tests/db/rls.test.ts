// @vitest-environment node
// Database tests for AGENTS.md section 3.2. Each test runs in a transaction that
// is rolled back, so the Neon database is left unchanged.
// Run with: npm run test:db (needs DATABASE_URL in .env.local).
import { Pool, type PoolClient } from "@neondatabase/serverless";
import { afterAll, describe, expect, it } from "vitest";

// Tests switch roles and write fixtures as the owner, so they use the owner connection.
const databaseUrl = process.env.DATABASE_MIGRATE_URL ?? process.env.DATABASE_URL;
const pool = databaseUrl ? new Pool({ connectionString: databaseUrl }) : null;

afterAll(async () => {
  await pool?.end();
});

type Attempt =
  | { ok: true; rowCount: number; rows: Record<string, unknown>[] }
  | { ok: false; code?: string; message: string };

// Runs a statement that may fail, without aborting the surrounding transaction.
async function attempt(c: PoolClient, sql: string, params: unknown[] = []): Promise<Attempt> {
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

async function inTransaction(fn: (c: PoolClient) => Promise<void>): Promise<void> {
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
async function asUser(c: PoolClient, userId: string): Promise<void> {
  await c.query("set local role app_user");
  await c.query("select set_config('app.user_id', $1, true)", [userId]);
}

async function asOwner(c: PoolClient): Promise<void> {
  await c.query("reset role");
}

// profiles.id references Better Auth's "user" table (migration 0006), so each test user
// needs an auth row first.
async function seedAuthUsers(c: PoolClient, users: [string, string][]): Promise<void> {
  for (const [id, email] of users) {
    await c.query(
      'insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") values ($1, $2, $3, true, now(), now())',
      [id, id, email],
    );
  }
}

async function seedUsers(c: PoolClient): Promise<void> {
  await seedAuthUsers(c, [
    ['admin-1', 'owner@test.local'],
    ['emp-a', 'ali@test.local'],
    ['emp-b', 'sam@test.local'],
    ['pending-1', 'new@test.local'],
  ]);
  await c.query(`
    insert into profiles (id, full_name, email, role, status) values
      ('admin-1', 'Owner', 'owner@test.local', 'admin', 'active'),
      ('emp-a', 'Ali', 'ali@test.local', 'employee', 'active'),
      ('emp-b', 'Sam', 'sam@test.local', 'employee', 'active'),
      ('pending-1', 'New', 'new@test.local', 'employee', 'pending')
  `);
}

async function seededTaskIds(c: PoolClient, count: number): Promise<string[]> {
  const result = await c.query(
    "select id from tasks where archived_at is null order by sort_order limit $1",
    [count],
  );
  return result.rows.map((r) => String(r.id));
}

const describeDb = databaseUrl ? describe : describe.skip;

describeDb("profiles", () => {
  it("an employee can read only their own profile", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      await asUser(c, "emp-a");
      const own = await c.query("select id from profiles where id = 'emp-a'");
      const other = await c.query("select id from profiles where id = 'emp-b'");
      expect(own.rowCount).toBe(1);
      expect(other.rowCount).toBe(0);
    }));

  it("an employee cannot change their own role", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      await asUser(c, "emp-a");
      const result = await attempt(c, "update profiles set role = 'admin' where id = 'emp-a'");
      expect(result).toMatchObject({ ok: false, code: "42501" });
    }));

  it("an employee cannot change their own status", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      await asUser(c, "emp-a");
      const result = await attempt(
        c,
        "update profiles set status = 'active' where id = 'pending-1'",
      );
      expect(result).toMatchObject({ ok: false, code: "42501" });
    }));

  it("an employee can update their own name and phone", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      await asUser(c, "emp-a");
      const result = await attempt(
        c,
        "update profiles set full_name = 'Ali K', phone = '555-0100' where id = 'emp-a'",
      );
      expect(result.ok).toBe(true);
    }));

  it("an employee cannot change another employee's name", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      await asUser(c, "emp-a");
      await c.query("update profiles set full_name = 'Changed' where id = 'emp-b'");
      await asOwner(c);
      const check = await c.query("select full_name from profiles where id = 'emp-b'");
      expect(check.rows[0]?.full_name).toBe("Sam");
    }));
});

describeDb("tasks and checklists", () => {
  it("an employee cannot insert a task", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      const [taskId] = await seededTaskIds(c, 1);
      const checklist = await c.query("select checklist_id from tasks where id = $1", [taskId]);
      await asUser(c, "emp-a");
      const result = await attempt(
        c,
        "insert into tasks (checklist_id, title, scheduled_time) values ($1, 'Sneaky', '09:00')",
        [checklist.rows[0]?.checklist_id],
      );
      expect(result).toMatchObject({ ok: false, code: "42501" });
    }));

  it("an employee cannot edit a task (no rows change)", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      const [taskId] = await seededTaskIds(c, 1);
      await asUser(c, "emp-a");
      const result = await c.query("update tasks set title = 'Changed' where id = $1", [taskId]);
      expect(result.rowCount).toBe(0);
      await asOwner(c);
      const check = await c.query("select title from tasks where id = $1", [taskId]);
      expect(check.rows[0]?.title).not.toBe("Changed");
    }));

  it("an employee cannot read archived tasks", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      const [taskId] = await seededTaskIds(c, 1);
      await asOwner(c);
      await c.query("update tasks set archived_at = now() where id = $1", [taskId]);
      await asUser(c, "emp-a");
      const result = await c.query("select id from tasks where id = $1", [taskId]);
      expect(result.rowCount).toBe(0);
    }));

  it("an admin can edit a task", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      const [taskId] = await seededTaskIds(c, 1);
      await asUser(c, "admin-1");
      const result = await c.query("update tasks set title = 'Renamed' where id = $1", [taskId]);
      expect(result.rowCount).toBe(1);
    }));
});

describeDb("completions", () => {
  it("an active employee records their own check-off through the function", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      const [taskId] = await seededTaskIds(c, 1);
      await asUser(c, "emp-a");
      const result = await c.query(
        "select completed_by, task_title_snapshot from record_completion($1, null, null)",
        [taskId],
      );
      expect(result.rows[0]?.completed_by).toBe("emp-a");
      expect(result.rows[0]?.task_title_snapshot).toBeTruthy();
    }));

  it("an employee cannot insert a completion for someone else", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      const [taskId] = await seededTaskIds(c, 1);
      await asUser(c, "emp-a");
      const result = await attempt(
        c,
        `insert into task_completions (task_id, completed_by, store_date, scheduled_time_snapshot, task_title_snapshot)
         values ($1, 'emp-b', store_today(), '10:30', 'Forged')`,
        [taskId],
      );
      expect(result).toMatchObject({ ok: false, code: "42501" });
    }));

  it("a second active check-off for the same task on the same day is rejected", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      const [taskId] = await seededTaskIds(c, 1);
      await asUser(c, "emp-a");
      await c.query("select * from record_completion($1, null, null)", [taskId]);
      const again = await attempt(c, "select * from record_completion($1, null, null)", [taskId]);
      expect(again).toMatchObject({ ok: false, code: "23505" });
    }));

  it("a pending employee cannot record a check-off", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      const [taskId] = await seededTaskIds(c, 1);
      await asUser(c, "pending-1");
      const result = await attempt(c, "select * from record_completion($1, null, null)", [taskId]);
      expect(result).toMatchObject({ ok: false, code: "42501" });
    }));

  it("an employee sees today's check-offs by others, but not past days", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      const [todayTask, pastTask] = await seededTaskIds(c, 2);
      await asOwner(c);
      await c.query(
        `insert into task_completions (task_id, completed_by, store_date, scheduled_time_snapshot, task_title_snapshot)
         values ($1, 'emp-b', store_today(), '10:30', 'Today'),
                ($2, 'emp-b', store_today() - 1, '10:30', 'Yesterday')`,
        [todayTask, pastTask],
      );
      await asUser(c, "emp-a");
      const visible = await c.query(
        "select task_title_snapshot from task_completions where completed_by = 'emp-b'",
      );
      expect(visible.rows.map((r) => r.task_title_snapshot)).toEqual(["Today"]);
    }));

  it("an employee can undo their own check-off within the window", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      const [taskId] = await seededTaskIds(c, 1);
      await asUser(c, "emp-a");
      const done = await c.query("select id from record_completion($1, null, null)", [taskId]);
      const id = done.rows[0]?.id;
      const undone = await c.query("select undone_by from undo_completion($1)", [id]);
      expect(undone.rows[0]?.undone_by).toBe("emp-a");
    }));

  it("an employee cannot undo someone else's check-off", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      const [taskId] = await seededTaskIds(c, 1);
      await asOwner(c);
      const other = await c.query(
        `insert into task_completions (task_id, completed_by, store_date, scheduled_time_snapshot, task_title_snapshot)
         values ($1, 'emp-b', store_today(), '10:30', 'Sam''s') returning id`,
        [taskId],
      );
      await asUser(c, "emp-a");
      const result = await attempt(c, "select * from undo_completion($1)", [other.rows[0]?.id]);
      expect(result).toMatchObject({ ok: false, code: "42501" });
    }));

  it("an employee cannot undo after the undo window closes", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      const [taskId] = await seededTaskIds(c, 1);
      await asOwner(c);
      const old = await c.query(
        `insert into task_completions (task_id, completed_by, store_date, scheduled_time_snapshot, task_title_snapshot, completed_at)
         values ($1, 'emp-a', store_today(), '10:30', 'Old', now() - interval '3 hours') returning id`,
        [taskId],
      );
      await asUser(c, "emp-a");
      const result = await attempt(c, "select * from undo_completion($1)", [old.rows[0]?.id]);
      expect(result).toMatchObject({ ok: false, code: "42501" });
    }));

  it("an admin can undo anyone's check-off at any time", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      const [taskId] = await seededTaskIds(c, 1);
      await asOwner(c);
      const old = await c.query(
        `insert into task_completions (task_id, completed_by, store_date, scheduled_time_snapshot, task_title_snapshot, completed_at)
         values ($1, 'emp-a', store_today(), '10:30', 'Old', now() - interval '3 hours') returning id`,
        [taskId],
      );
      await asUser(c, "admin-1");
      const result = await c.query("select undone_by from undo_completion($1)", [old.rows[0]?.id]);
      expect(result.rows[0]?.undone_by).toBe("admin-1");
    }));
});

describeDb("admin functions and audit", () => {
  it("an admin can approve a pending employee; an employee cannot", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      await asUser(c, "emp-a");
      const denied = await attempt(c, "select * from set_profile_status('pending-1', 'active')");
      expect(denied).toMatchObject({ ok: false, code: "42501" });

      await asUser(c, "admin-1");
      const approved = await c.query(
        "select status, approved_by from set_profile_status('pending-1', 'active')",
      );
      expect(approved.rows[0]).toMatchObject({ status: "active", approved_by: "admin-1" });
    }));

  it("the admin account cannot be deactivated", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      await asUser(c, "admin-1");
      const result = await attempt(c, "select * from set_profile_status('admin-1', 'deactivated')");
      expect(result).toMatchObject({ ok: false, code: "42501" });
    }));

  it("an employee cannot read the audit log; an admin can", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      const [taskId] = await seededTaskIds(c, 1);
      await asUser(c, "emp-a");
      await c.query("select * from record_completion($1, null, null)", [taskId]);
      const employeeView = await c.query("select id from audit_log");
      expect(employeeView.rowCount).toBe(0);

      await asUser(c, "admin-1");
      const adminView = await c.query(
        "select id from audit_log where action = 'completion.created'",
      );
      expect(adminView.rowCount).toBeGreaterThan(0);
    }));

  it("no app user can read the private config", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      await asUser(c, "admin-1");
      const result = await attempt(c, "select value from app_private_config");
      expect(result).toMatchObject({ ok: false, code: "42501" });
    }));
});

describeDb("account creation", () => {
  it("a verified admin email becomes an active admin; other emails stay pending", () =>
    inTransaction(async (c) => {
      await asOwner(c);
      // Use a test admin address inside this rolled-back transaction, so the real owner
      // account (which may already exist in this database) is not touched.
      const adminEmail = "owner-test@test.local";
      await c.query("update app_private_config set value = $1 where key = 'admin_email'", [
        adminEmail,
      ]);

      await seedAuthUsers(c, [
        ["new-1", "someone@test.local"],
        ["owner-x", adminEmail],
      ]);

      await c.query("set local role app_user");
      const pending = await c.query(
        "select role, status from create_profile('new-1', 'someone@test.local', 'Someone', null, true)",
      );
      expect(pending.rows[0]).toMatchObject({ role: "employee", status: "pending" });

      const unverifiedOwner = await c.query(
        "select role, status from create_profile('owner-x', $1, 'Owner', null, false)",
        [adminEmail],
      );
      expect(unverifiedOwner.rows[0]).toMatchObject({ role: "employee", status: "pending" });

      const verifiedOwner = await c.query(
        "select role, status from create_profile('owner-x', $1, 'Owner', null, true)",
        [adminEmail],
      );
      expect(verifiedOwner.rows[0]).toMatchObject({ role: "admin", status: "active" });
    }));
});
