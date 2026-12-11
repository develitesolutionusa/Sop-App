# Decisions

Log of technical choices and any place where the docs differed from AGENTS.md.

## Phase 1

### Framework and versions

- **Next.js 16.5.1 (App Router, TypeScript, Tailwind CSS 4.3.3, ESLint 10 flat config).** Latest stable at the time of scaffolding, generated with `create-next-app@latest`. The scaffold's `next.config.ts` enables `cacheComponents` and `partialPrefetching`. Kept as generated; revisit if they interfere with auth in Phase 3.
- **React 19.3.1**, **TypeScript 5.9.3**.
- **Node 24 LTS** is the baseline. `@types/node` is `^24` to match. Vite (pulled in by Vitest) needs `@types/node` 20.19+ or 22.12+, so `^20` caused a peer conflict.

### UI

- **shadcn/ui, style `base-nova`** (the current default from the CLI, built on `@base-ui/react`). Components added: button, card, badge, progress, sonner.
- The `cn` helper comes from the shadcn-maintained `cn` package (`shadcn-ui/cn` on GitHub), which the generated `components/ui/*` files import. It is a drop-in for `clsx` + `tailwind-merge`. Kept as generated. `clsx` and `tailwind-merge` were removed as unused.
- **Theme:** `next-themes` with `attribute="class"`, `defaultTheme="system"`, so the dark mode follows the device unless the user picks a theme.
- **Font:** Lexend via `next/font/google` (AGENTS.md suggests Lexend). Geist Mono is kept for code only.
- **Palette:** the hex values from AGENTS.md section 4 are the source. Light background `#F6F7F3`, ink `#12343B`. Dark is a deepened teal, `#0E2226` background. Derived values are the soft saffron tint `#FBEFD0` (light accent) and `#3A2F12` (dark accent). Status colours are slightly lightened in dark mode (`#3FA871`, `#E0953F`, `#E0604F`) so they stay legible on dark teal.
- **Contrast note:** the success green `#2F8F5B` on the paper background is around 4.1:1, under the WCAG AA 4.5:1 for small text. Use it only with bold text or large sizes, or on a dark chip, when status badges are built in Phase 4.

### Testing

- **Vitest 5.1.2 with the `vmThreads` pool.** On this Windows machine, the default `threads` and `forks` pools failed with "Vitest failed to find the current suite", even for a one-line test with no config. Also `vi.mock` of an npm package was not applied in this pool. The theme test therefore uses the real `ThemeProvider` and checks the `dark` class on `<html>`. Re-check the default pool when upgrading Vitest and switch back if it works.
- Playwright 1.66 runs desktop and tablet-width Chromium projects. Chromium is installed with `npx playwright install chromium`.

### Tooling

- Prettier 3.10 with `eslint-config-prettier`, Husky 9 and lint-staged 17.
- `vite-tsconfig-paths` was removed. Vitest supports `resolve.tsconfigPaths` natively.

## Open items

- None blocking. Neon and Better Auth are set up in Phase 2 and Phase 3.

## Backend change (after Phase 1)

- **Backend is Next.js only.** Server actions and route handlers do all backend work.
- **Database: Neon Postgres**, AWS US East 2 (Ohio), for the US store in Chicago. Replaces Supabase.
- **Auth: Better Auth** mounted at `app/api/auth/[...all]/route.ts`. Replaces Supabase Auth.
- **Realtime: Neon Realtime** for live check-offs. **File storage: Neon Object Storage** for photos.
- **Functions and AI Gateway: not used.**
- Because Neon has no `auth.uid()`, authorization is enforced in the Next.js server layer, with RLS driven by per-transaction session settings. Confirm the pattern in Phase 2.
- AGENTS.md updated to match. Its earlier Supabase references were replaced.

## Phase 2 — Neon database

- **Access layer: `@neondatabase/serverless` with plain SQL migrations.** No ORM. Migrations are hand-written SQL in `db/migrations/`, applied by `scripts/db-migrate.mjs` (`npm run db:migrate`). Each file runs once, in a transaction, and is recorded in `schema_migrations`. Reasons: RLS, security definer functions and partial indexes are easier to read and review in SQL. Revisit an ORM only if the query layer grows.
- **Generated TypeScript types are not done yet.** With raw SQL there is nothing to generate from. Types for query results will be written next to the queries in Phase 4, or a generator will be chosen then.
- **Roles.** `app_user` is a `NOLOGIN` role that owns no tables. All app access uses it through `set role` or a login role that is a member of it. The migration owner (`neondb_owner`) is granted membership in 0005 so the tests can switch roles. A dedicated `LOGIN` role for the running app, with its own password, is set up in Phase 3.
- **Per-request identity.** The server runs `select set_config('app.user_id', '<id>', true)` inside each transaction. RLS policies and helpers (`current_app_user_id()`, `is_admin()`, `is_active_user()`) read that value.
- **Writes go through functions.** Completions (`record_completion`), undo (`undo_completion`), approval (`set_profile_status`) and profile creation (`create_profile`) are `security definer` functions. They check the caller, write the audit log, and are granted only to `app_user`. Column grants stop the app role writing `profiles.role`, `profiles.status` or approval fields directly.
- **Admin email.** Stored in `app_private_config` by the migration runner, from `ADMIN_EMAIL`. The app role has no access to that table.
- **Admin grant needs a verified email.** `create_profile` makes a user admin only when `p_email_verified` is true and the email matches the stored admin email. Phase 3 must call it again after email verification, and must not trust unverified sign-ups.
- **Profile ids are text.** `profiles.id` does not yet reference Better Auth's `user` table, because that table does not exist until Phase 3. The foreign key is added in the Phase 3 migration.
- **Database tests.** `tests/db/rls.test.ts` (23 tests) run through `npm run test:db` with the `vmThreads` pool. Each test is a transaction that is rolled back. They cover the 3.2 rules, function checks, the undo window, the unique active check-off, admin-only functions and the audit log.
- **Migration runner.** `scripts/db-migrate.mjs` loads `.env.local` through `node --env-file-if-exists`. Re-running is safe.

## Open items for Phase 2

- **Apply from zero on a fresh branch** (Done-when). Not run yet. It needs a new Neon branch, and I'd rather confirm that before creating one.
- **Rotate the database password.** The connection string was pasted into chat, so treat it as exposed.
- **Email uniqueness.** `profiles.email` is unique. An unverified sign-up using the owner's email could block the owner from registering. Phase 3 must handle this, probably by reserving the admin email or by checking verification first.

## Phase 3 — Authentication

- **Better Auth 1.7.30 with `pg` Pool.** Config in `lib/auth.ts`, route handler in `app/api/auth/[...all]/route.ts`, client in `lib/auth-client.ts` with `inferAdditionalFields` for the `phone` field. Tables are created with `npx auth@latest migrate --yes --config lib/auth.ts`, which must run before `npm run db:migrate` (migration 0006 links `profiles.id` to `"user"(id)`).
- **Profile creation through database functions.** `databaseHooks.user.create.after` calls `create_profile(..., false)`. `emailVerification.afterEmailVerification` calls it again with `true`. The admin is granted only when the email is verified and matches the stored admin email. The admin path therefore cannot be reached by an unverified sign-up.
- **Session verification on the server.** `server/queries/profile.ts` calls `auth.api.getSession` on every request, then loads the profile through `withUserContext`, which sets the app role and `app.user_id` for RLS. `proxy.ts` only checks that a session cookie exists, as an optimistic redirect. Layouts (`app/admin/layout.tsx`, `app/app/layout.tsx`) run the real role check.
- **Routing.** `lib/auth/destination.ts` is a pure function: no session goes to sign-in, deactivated to `/deactivated`, pending to `/sign-in`, admin to `/admin`, employee to `/app`. `/go` applies it after sign-in.
- **Next.js 16 uses `proxy.ts`** (replaces `middleware.ts`), exporting `proxy`.
- **Email transport: SMTP via `nodemailer`** (latest). `lib/email/send-email.ts` uses `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` (server only). Gmail works with an app password. Without `SMTP_HOST`, development prints to the console and production throws. Errors log only the error class, since SMTP error text can echo credentials or the recipient. Gmail's sending limits suit this app's volume, but a dedicated provider would be better if volume grows.
- **Better Auth options not confirmed in the docs:** `minPasswordLength` and `autoSignIn` (placement unconfirmed), and whether a session exists inside `user.create.after`. Password rules are enforced by the Zod schema in `lib/validators/auth.ts` (10+ characters, a letter and a number), not by Better Auth.
- **SSL warning from `pg`:** `sslmode=require` is treated as `verify-full` today. A future `pg` will change this. Fix with `uselibpqcompat=true&sslmode=require` in `DATABASE_URL`, or choose `verify-full` explicitly.

## Open items for Phase 3

- **SMTP credentials.** Set `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` (Gmail app password) and `EMAIL_FROM` in `.env.local` before mail reaches a real inbox. Needs your account and app password.
- **`sop_app` login role** (from Phase 2). The app still connects as the owner, which bypasses RLS. Not done yet.
- **Email uniqueness** (from Phase 2). An unverified sign-up with the owner's email can block the owner. Not handled yet.
- **Playwright E2E** for sign-up, approval, employee blocked from `/admin`. Not written yet.
- **HTTP flow test** (sign-up, verify, sign-in, role routing) is blocked: port 3000 is held by an older dev server (PID 11304), and Next allows only one dev server per project.

## Phase 5 — Admin: employees, checklists, tasks, settings

- **Audit by trigger, not by app code.** `audit_row_change` (checklists, tasks, settings) and `audit_profile_change` (employee name and phone) run as security definer and write `audit_log`. Admin edits go through direct table writes limited by RLS and column grants, so a write cannot skip the audit log.
- **Named approval actions.** `set_profile_status` replaces the 0004 version. It writes `employee.approved`, `employee.rejected`, `employee.deactivated` or `employee.reactivated`, and rejects `pending` as a target and a repeat change.
- **Reject means deactivated.** There is no separate "rejected" status in the schema, so a rejected sign-up sees the "Account deactivated" screen.
- **Up and down buttons instead of drag.** AGENTS.md asks for drag to reorder. Buttons were chosen because they work the same with touch, keyboard and screen readers. `move_task` and `move_checklist` renumber in steps of 10 so the order stays distinct.
- **Edits do not rewrite history.** `record_completion` copies the task's time and title into the check-off. Editing a task later leaves past check-offs unchanged, and a DB test checks this.
- **Profile ids are text.** Employee routes accept any non-empty id up to 100 characters, not uuids, because Better Auth ids are text.
- **Server-only access errors.** `AccessError` in `server/actions/errors.ts` carries messages for people through `toActionError`, so owner-only and inactive-account messages are not replaced with the generic error.
- **Shared DB test helpers.** `tests/db/harness.ts` is used by `admin.test.ts`. `rls.test.ts` still has its own copy. Switching it to the shared file is a small follow-up.
