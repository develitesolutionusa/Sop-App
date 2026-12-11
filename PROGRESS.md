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
