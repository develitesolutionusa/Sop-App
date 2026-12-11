# Progress

## Phase 1 — Project setup (complete)

Next.js 16 app with TypeScript strict, Tailwind 4, shadcn/ui, brand light and dark tokens, Lexend font, theme toggle, placeholder home page, Prettier, Husky and lint-staged, Vitest and Playwright. See `DECISIONS.md`.

## Phase 2 — Neon database (complete)

### What was built

- Plain SQL migrations in `db/migrations/` (0001 to 0005), applied with `npm run db:migrate`.
- Tables: `store_settings`, `profiles`, `checklists`, `tasks`, `task_completions`, `audit_log`, `app_private_config`.
- Access helpers: `current_app_user_id()`, `is_active_user()`, `is_admin()`, `store_now()`, `store_today()`.
- RLS on every table, with column grants so the app role cannot change `role` or `status`.
- Write functions: `record_completion`, `undo_completion`, `set_profile_status`, `create_profile`. Each checks the caller and writes the audit log.
- Seed data: the Opening and Closing checklists and their tasks from AGENTS.md section 1.4.
- Database tests: 23 passing, run with `npm run test:db`.

### How to test manually

1. Put `DATABASE_URL` in `.env.local`, then run `npm run db:migrate`. Running it again changes nothing.
2. Run `npm run test:db`. All 23 should pass.
3. Run `npm run test`, `npm run lint`, `npm run typecheck`. All should pass.

### Open questions

- Fresh-database check: all migrations applied from zero to a new Neon project (zero-check, AWS US East 2), and all 23 database tests passed there. It was a separate project, not a branch.
- The database password was pasted into chat. Rotate it in the Neon console and update `.env.local`.
- Email uniqueness and admin email verification need handling in Phase 3. See `DECISIONS.md`.
- Phase 2 is complete once the password rotation and the Phase 3 `sop_app` login role are done.

## Phase 5 — Admin: employees, checklists, tasks, settings (built, not yet committed)

### What was built

- **Migration `0009_admin_management.sql`.** Audit trigger on checklists, tasks, store settings and employee name/phone edits, so direct admin writes are always logged. `set_profile_status` now writes named actions (`employee.approved`, `employee.rejected`, `employee.deactivated`, `employee.reactivated`) and refuses `pending` as a target. `move_task` and `move_checklist` reorder atomically in steps of 10.
- **Employees** (`/admin/employees`, `/admin/employees/[id]`). Search by name or email, filter by status, approve, reject, deactivate, reactivate, edit name and phone, and view check-off history (on time, late or missed, using the scheduled time saved with each check-off). The owner account cannot be deactivated.
- **Checklists and tasks** (`/admin/checklists`, `/admin/tasks/new`, `/admin/tasks/[id]`). Add, rename, show or hide checklists. Add, edit, archive and restore tasks (title, description, time, days, note and photo flags). Move items up and down. Archived tasks are kept and can be restored.
- **Settings** (`/admin/settings`). Store name, timezone (validated), grace minutes, undo minutes.
- **Audit log** (`/admin/audit`). Filter by area and date range, newest first, up to 300 entries, shown in the store timezone.
- **Shell.** Sidebar on tablets and landscape, bottom bar on phones. Top bar shows the store name, today's date in the store timezone, and the owner's name.
- **Tests.** 12 new database tests in `tests/db/admin.test.ts` (approval goes live immediately, audit actions, owner protection, employees blocked from admin writes, audit on task edits, reordering, and check-off snapshots unchanged after a task edit). Unit tests for the validators and labels. Totals: 35 database tests, 53 unit tests.

### How to test manually

1. `npm run db:migrate`, then `npm run dev`.
2. Sign in as the owner. Check Employees: approve a pending sign-up, then sign in as them in a private window. They should reach `/app` without any other step.
3. Checklists: add a task, move it, edit its time, archive it, then restore it. Check Audit log for each change.
4. Mark a task done as an employee, then change that task's time as the owner. The check-off history should still show the original time.
5. Settings: set an invalid timezone (rejected), then a valid one.

### Open questions and gaps

- **Phase 4 is not fully done.** Realtime (Neon Realtime) is not implemented, and its "two browsers see each other's check-offs live" check has not been run. I started Phase 5 as you asked, and Phase 5 does not depend on realtime.
- **Drag to reorder** is replaced by Up and Down buttons, which work the same with touch, keyboard and screen readers. Say if you want true drag and drop added.
- **Reject** a sign-up sets the account to deactivated, so the person sees the "Account deactivated" screen.
- **End-to-end (Playwright) tests** for these screens are not written yet. They need a running server with a test database and email set up.
- **Not committed.** The branch already holds uncommitted Phase 3 and 4 work, so I left the commit for you to make.
- The `package.json` still lists `@supabase/*` packages from before the Neon move. They are unused and should be removed in a separate change.
