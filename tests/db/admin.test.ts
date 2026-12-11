// @vitest-environment node
// Database tests for Phase 5 (admin management). Run with: npm run test:db.
import { afterAll, describe, expect, it } from "vitest";
import type { PoolClient } from "@neondatabase/serverless";
import {
  asOwner,
  asUser,
  attempt,
  databaseUrl,
  inTransaction,
  pool,
  seedAuthUsers,
} from "./harness";

afterAll(async () => {
  await pool?.end();
});

async function seedUsers(c: PoolClient): Promise<void> {
  await seedAuthUsers(c, [
    ["admin-1", "owner@test.local"],
    ["emp-a", "ali@test.local"],
    ["pending-1", "new@test.local"],
  ]);
  await c.query(`
    insert into profiles (id, full_name, email, role, status) values
      ('admin-1', 'Owner', 'owner@test.local', 'admin', 'active'),
      ('emp-a', 'Ali', 'ali@test.local', 'employee', 'active'),
      ('pending-1', 'New', 'new@test.local', 'employee', 'pending')
  `);
}

// Creates a checklist with three active tasks, all scheduled every day, as the owner.
async function seedChecklist(c: PoolClient): Promise<{ checklistId: string; taskIds: string[] }> {
  const list = await c.query<{ id: string }>(
    "insert into checklists (name, sort_order) values ('Test list', 900) returning id",
  );
  const checklistId = list.rows[0]!.id;
  const taskIds: string[] = [];
  for (const [i, title] of ["First", "Second", "Third"].entries()) {
    const row = await c.query<{ id: string }>(
      `insert into tasks (checklist_id, title, scheduled_time, sort_order)
       values ($1, $2, '10:30', $3) returning id`,
      [checklistId, title, (i + 1) * 10],
    );
    taskIds.push(row.rows[0]!.id);
  }
  return { checklistId, taskIds };
}

async function orderOf(c: PoolClient, checklistId: string): Promise<string[]> {
  const result = await c.query<{ title: string }>(
    "select title from tasks where checklist_id = $1 order by sort_order",
    [checklistId],
  );
  return result.rows.map((r) => r.title);
}

const describeDb = databaseUrl ? describe : describe.skip;

describeDb("employee approval", () => {
  it("approving a pending user makes them active straight away", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      await asUser(c, "admin-1");
      await c.query("select * from set_profile_status('pending-1', 'active')");

      await asOwner(c);
      const status = await c.query("select status from profiles where id = 'pending-1'");
      expect(status.rows[0]?.status).toBe("active");

      await asUser(c, "pending-1");
      const active = await c.query("select is_active_user() as ok");
      expect(active.rows[0]?.ok).toBe(true);
    }));

  it("approval and rejection write their own audit actions", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      await asUser(c, "admin-1");
      await c.query("select * from set_profile_status('pending-1', 'active')");
      await c.query("select * from set_profile_status('emp-a', 'deactivated')");
      await c.query("select * from set_profile_status('emp-a', 'active')");

      await asOwner(c);
      const log = await c.query(
        "select action from audit_log where entity_id in ('pending-1', 'emp-a') order by id",
      );
      expect(log.rows.map((r) => r.action)).toEqual([
        "employee.approved",
        "employee.deactivated",
        "employee.reactivated",
      ]);
    }));

  it("rejecting a pending user deactivates them and is audited as a rejection", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      await asUser(c, "admin-1");
      await c.query("select * from set_profile_status('pending-1', 'deactivated')");

      await asOwner(c);
      const log = await c.query("select action from audit_log where entity_id = 'pending-1'");
      expect(log.rows.map((r) => r.action)).toEqual(["employee.rejected"]);
    }));

  it("an employee cannot approve or deactivate anyone", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      await asUser(c, "emp-a");
      const result = await attempt(c, "select * from set_profile_status('pending-1', 'active')");
      expect(result).toMatchObject({ ok: false, code: "42501" });
    }));

  it("the owner account cannot be deactivated", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      await asUser(c, "admin-1");
      const result = await attempt(c, "select * from set_profile_status('admin-1', 'deactivated')");
      expect(result).toMatchObject({ ok: false, code: "42501" });
    }));

  it("pending is not a valid target, and a repeat change is refused", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      await asUser(c, "admin-1");
      const pending = await attempt(c, "select * from set_profile_status('emp-a', 'pending')");
      expect(pending).toMatchObject({ ok: false, code: "22023" });
      const repeat = await attempt(c, "select * from set_profile_status('emp-a', 'active')");
      expect(repeat.ok).toBe(false);
    }));
});

describe("admin edits are audited", () => {
  it("changing an employee's name is written to the audit log", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      await asUser(c, "admin-1");
      await c.query("update profiles set full_name = 'Ali K' where id = 'emp-a'");

      await asOwner(c);
      const log = await c.query(
        "select action, details from audit_log where entity = 'profile' and entity_id = 'emp-a'",
      );
      expect(log.rows.map((r) => r.action)).toEqual(["employee.updated"]);
    }));

  it("creating and editing a task each write an audit row", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      await asUser(c, "admin-1");
      const list = await c.query<{ id: string }>(
        "insert into checklists (name, sort_order) values ('Audit list', 901) returning id",
      );
      const checklistId = list.rows[0]!.id;
      const created = await c.query<{ id: string }>(
        `insert into tasks (checklist_id, title, scheduled_time)
         values ($1, 'Mop', '09:00') returning id`,
        [checklistId],
      );
      const taskId = created.rows[0]!.id;
      await c.query("update tasks set title = 'Mop floor' where id = $1", [taskId]);

      await asOwner(c);
      const log = await c.query(
        "select action from audit_log where entity = 'task' and entity_id = $1 order by id",
        [taskId],
      );
      expect(log.rows.map((r) => r.action)).toEqual(["task.created", "task.updated"]);
    }));

  it("an employee cannot edit tasks or move them", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      await asOwner(c);
      const { taskIds } = await seedChecklist(c);
      await asUser(c, "emp-a");
      const edit = await attempt(c, "update tasks set title = 'Hacked' where id = $1", [
        taskIds[0],
      ]);
      expect(edit.ok ? edit.rowCount : 0).toBe(0);
      const move = await attempt(c, "select * from move_task($1, 'up')", [taskIds[1]]);
      expect(move).toMatchObject({ ok: false, code: "42501" });
    }));
});

describe("ordering", () => {
  it("moving a task up swaps it with its neighbour and keeps the order distinct", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      await asOwner(c);
      const { checklistId, taskIds } = await seedChecklist(c);
      await asUser(c, "admin-1");
      await c.query("select move_task($1, 'up')", [taskIds[1]]);

      await asOwner(c);
      expect(await orderOf(c, checklistId)).toEqual(["Second", "First", "Third"]);
      const distinct = await c.query(
        "select count(distinct sort_order)::int as n from tasks where checklist_id = $1",
        [checklistId],
      );
      expect(distinct.rows[0]?.n).toBe(3);
    }));

  it("moving the first task up, or the last task down, does nothing", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      await asOwner(c);
      const { checklistId, taskIds } = await seedChecklist(c);
      await asUser(c, "admin-1");
      await c.query("select move_task($1, 'up')", [taskIds[0]!]);
      await c.query("select move_task($1, 'down')", [taskIds[2]!]);

      await asOwner(c);
      expect(await orderOf(c, checklistId)).toEqual(["First", "Second", "Third"]);
    }));
});

describe("task edits never change past check-offs", () => {
  it("a completion keeps the scheduled time and title it was made with", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      await asOwner(c);
      const { taskIds } = await seedChecklist(c);
      await asUser(c, "emp-a");
      const done = await c.query<{ id: string }>(
        "select id from record_completion($1, null, null)",
        [taskIds[0]],
      );
      const completionId = done.rows[0]!.id;

      await asUser(c, "admin-1");
      await c.query("update tasks set scheduled_time = '08:00', title = 'Renamed' where id = $1", [
        taskIds[0],
      ]);

      await asOwner(c);
      const snapshot = await c.query(
        "select scheduled_time_snapshot::text as t, task_title_snapshot as title from task_completions where id = $1",
        [completionId],
      );
      expect(snapshot.rows[0]).toEqual({ t: "10:30:00", title: "First" });
    }));
});

describe("deleting checklists and tasks", () => {
  it("the owner can delete a task with no check-offs, and the delete is audited", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      await asOwner(c);
      const { taskIds } = await seedChecklist(c);
      await asUser(c, "admin-1");
      await c.query("select delete_task($1)", [taskIds[0]]);

      await asOwner(c);
      const left = await c.query("select id from tasks where id = $1", [taskIds[0]]);
      expect(left.rowCount).toBe(0);
      const log = await c.query("select action from audit_log where entity_id = $1", [taskIds[0]]);
      expect(log.rows.at(-1)?.action).toBe("task.deleted");
    }));

  it("a task with a check-off cannot be deleted, so its report history stays", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      await asOwner(c);
      const { taskIds } = await seedChecklist(c);
      await asUser(c, "emp-a");
      await c.query("select id from record_completion($1, null, null)", [taskIds[0]]);

      await asUser(c, "admin-1");
      const result = await attempt(c, "select delete_task($1)", [taskIds[0]]);
      expect(result.ok).toBe(false);

      await asOwner(c);
      const left = await c.query("select id from tasks where id = $1", [taskIds[0]]);
      expect(left.rowCount).toBe(1);
    }));

  it("the owner can delete a checklist with no check-offs, together with its tasks", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      await asOwner(c);
      const { checklistId } = await seedChecklist(c);
      await asUser(c, "admin-1");
      await c.query("select delete_checklist($1)", [checklistId]);

      await asOwner(c);
      const lists = await c.query("select id from checklists where id = $1", [checklistId]);
      const tasks = await c.query("select id from tasks where checklist_id = $1", [checklistId]);
      expect(lists.rowCount).toBe(0);
      expect(tasks.rowCount).toBe(0);
    }));

  it("a checklist whose tasks have check-offs cannot be deleted", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      await asOwner(c);
      const { checklistId, taskIds } = await seedChecklist(c);
      await asUser(c, "emp-a");
      await c.query("select id from record_completion($1, null, null)", [taskIds[0]]);

      await asUser(c, "admin-1");
      const result = await attempt(c, "select delete_checklist($1)", [checklistId]);
      expect(result.ok).toBe(false);
    }));

  it("an employee cannot delete a task", () =>
    inTransaction(async (c) => {
      await seedUsers(c);
      await asOwner(c);
      const { taskIds } = await seedChecklist(c);
      await asUser(c, "emp-a");
      const result = await attempt(c, "select delete_task($1)", [taskIds[0]]);
      expect(result.ok).toBe(false);
    }));
});
