# AGENTS.md — Store SOP Checklist App

You are building a production-quality web app (installable on Android tablets as a PWA, convertible to an APK) that lets restaurant employees complete their Opening and Closing SOP checklists, and lets the owner (admin) see exactly who completed each task and at what time.

Read this whole file before writing any code. Work **one phase at a time**, in order. Do not start the next phase until the current phase's "Done when" checklist passes and you have summarized what you built.

---

## 0. Ground rules for the agent

### 0.1 Always use the latest official docs
- Before using any library, check its **current official documentation** (use the docs MCP / web search if available, e.g. Context7). Do not rely on memory for APIs, config formats, or CLI flags.
- Install the **latest stable** versions (`npm install <pkg>@latest`). Never pin to an old major version without a written reason in `DECISIONS.md`.
- Never use deprecated packages or APIs. Examples to avoid: `@supabase/auth-helpers-nextjs` (use `@supabase/ssr`), Next.js Pages Router patterns (use App Router), `getSession()` for server-side auth checks (use `getUser()` / `getClaims()` per current Supabase docs).
- If the docs disagree with this file, follow the docs and note the difference in `DECISIONS.md`.

### 0.2 Coding best practices
- **TypeScript strict mode** everywhere. No `any`. No `@ts-ignore` without a comment explaining why.
- Validate **every** input on the server with **Zod** (forms, server actions, route handlers, URL params).
- Keep business logic out of UI components. Put it in `lib/` (pure functions) and `server/` (data access).
- Small, focused components. One component per file. Name files in kebab-case.
- No secrets in client code. Only `NEXT_PUBLIC_*` variables may reach the browser. The Supabase **service role key is server-only**.
- Handle loading, empty, and error states for every screen. Errors explain what happened and how to fix it.
- Accessibility: semantic HTML, labels on every input, visible focus rings, 44×44px minimum touch targets (tablet use), color contrast WCAG AA, `prefers-reduced-motion` respected.
- Write tests as you go (see each phase). Lint and typecheck must pass with zero errors.
- Commit after each phase using Conventional Commits (`feat:`, `fix:`, `chore:`…).
- Never delete data the user can't get back. Prefer soft delete (`archived_at`) for employees and tasks.

### 0.3 How to report progress
At the end of each phase, write a short summary in `PROGRESS.md`: what was built, how to test it manually, and any open questions. Then stop and wait for the user to say "continue".

---

## 1. Product overview

### 1.1 Roles
| Role | Who | Can do |
|---|---|---|
| **Admin** | The owner. Exactly one fixed admin email, set in env `ADMIN_EMAIL`. | Everything: dashboard, reports, employees, tasks, settings, undo any check-off. |
| **Employee** | Staff who sign up and are approved by the admin. | See today's checklists, mark tasks done, undo their own check-off within 2 minutes, see their own history. |

- **Signing in with `ADMIN_EMAIL` always opens the Admin dashboard. Any other account opens the Employee dashboard.** There is no way to create a second admin from the UI.
- New sign-ups are **pending** until the admin approves them. Pending or deactivated users see a friendly "Waiting for approval" / "Account deactivated" screen and nothing else.

### 1.2 Core rule (the reason this app exists)
When an employee marks a task done, the app saves: **who** (user id), **which task**, **which date** (store's local date), **the scheduled time of the task at that moment** (snapshot), and **the exact completion timestamp** (server time, not client time). Reports must stay correct even if the admin later edits or archives a task.

### 1.3 Status rules
- **On time:** completed ≤ grace period after scheduled time (default 15 min, configurable).
- **Late:** completed after the grace period.
- **Missed:** not completed and the grace period has passed (or the day is over).
- **Pending:** not completed and still within time.
- All date/time math uses the **store timezone** setting (default `America/Chicago`), never the device timezone.

### 1.4 Default seed data
Opening checklist:
| Time | Task |
|---|---|
| 10:30 AM | Check lock stays open |
| 10:30 AM | Check open sign both sides |
| 10:30 AM | Check missed calls and follow up |
| 10:30 AM | Check pre-orders and tell the chef |
| 10:45 AM | Check water |
| 10:45 AM | Check tissues |
| 10:45 AM | Check floor and tables |
| 10:45 AM | Water plants |
| 11:00 AM | Send deals in group |
| 11:10 AM | Prepare appetizers |
| 11:30 AM | Check floor and tables again |
| 2:00 PM | Close curtains for sunlight |
| 4:00 PM | Open curtains |

Closing checklist:
| Time | Task |
|---|---|
| 10:30 PM | Check floor tables for cleaning |
| 10:30 PM | Check back door |
| 10:30 PM | Turn off open sign |
| 10:40 PM | Pack appetizers |
| 10:45 PM | Unplug tea and appetizer machines |
| 10:47 PM | Count cash and send to boss |
| 10:50 PM | Store food in freezer |
| 10:55 PM | Check tomorrow's pre-orders and send in group |
| 10:56 PM | Turn off all lights |
| 11:00 PM | Close door and check lock |

---

## 2. Tech stack

Verify current versions and setup steps in the official docs before installing.

- **Framework:** Next.js (latest, App Router, Server Components, Server Actions), React, TypeScript (strict)
- **Styling/UI:** Tailwind CSS (latest), shadcn/ui, lucide-react icons, Sonner for toasts
- **Forms:** React Hook Form + Zod (`@hookform/resolvers`)
- **Backend:** Supabase — Auth (email + password, email confirmation, password reset), Postgres, Row Level Security, Realtime
- **Supabase client:** `@supabase/ssr` (browser + server clients, middleware/proxy session refresh per current docs)
- **Dates:** `date-fns` + `date-fns-tz` (or `@date-fns/tz`, whichever the current docs recommend)
- **Charts:** Recharts (or shadcn charts)
- **Tables:** TanStack Table
- **Exports:** CSV (built in), PDF via `@react-pdf/renderer` or a server route
- **Testing:** Vitest + Testing Library (unit), Playwright (end-to-end)
- **Quality:** ESLint (current Next.js config), Prettier, Husky + lint-staged
- **Hosting:** Netlify (or Vercel). Database on Supabase.
- **PWA:** web app manifest + service worker (use the approach the current Next.js docs recommend). Must pass "installable" checks so it can be packaged as an APK with PWABuilder.

### 2.1 Environment variables (`.env.local`, never committed; provide `.env.example`)
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=        # or the publishable key, per current Supabase docs
SUPABASE_SERVICE_ROLE_KEY=            # server only
ADMIN_EMAIL=development.elitesolutionusa@gmail.com
NEXT_PUBLIC_APP_NAME=Store SOP
```

---

## 3. Data model (Supabase Postgres)

Create everything with **SQL migrations** in `supabase/migrations/`. Enable **RLS on every table**. Generate TypeScript types from the database (`supabase gen types`).

```
profiles
  id uuid pk references auth.users on delete cascade
  full_name text not null
  email text not null unique
  phone text null
  role text not null check (role in ('admin','employee')) default 'employee'
  status text not null check (status in ('pending','active','deactivated')) default 'pending'
  avatar_url text null
  created_at timestamptz default now()
  approved_at timestamptz null
  approved_by uuid null references profiles

store_settings (single row)
  id int pk default 1 check (id = 1)
  store_name text not null default 'My Store'
  timezone text not null default 'America/Chicago'
  grace_minutes int not null default 15
  undo_minutes int not null default 2
  updated_at timestamptz default now()

checklists
  id uuid pk
  name text not null            -- 'Opening', 'Closing', or custom
  sort_order int not null
  is_active boolean default true
  created_at timestamptz default now()

tasks
  id uuid pk
  checklist_id uuid not null references checklists
  title text not null
  description text null
  scheduled_time time not null
  days_of_week int[] not null default '{0,1,2,3,4,5,6}'   -- 0 = Sunday
  requires_note boolean default false
  requires_photo boolean default false
  sort_order int not null default 0
  archived_at timestamptz null
  created_at timestamptz default now()
  updated_at timestamptz default now()

task_completions
  id uuid pk
  task_id uuid not null references tasks
  completed_by uuid not null references profiles
  store_date date not null                    -- local date in store timezone
  scheduled_time_snapshot time not null
  task_title_snapshot text not null
  completed_at timestamptz not null default now()   -- server time
  note text null
  photo_path text null                        -- Supabase Storage path
  undone_at timestamptz null
  undone_by uuid null references profiles
  unique (task_id, store_date) where undone_at is null   -- partial unique index

audit_log
  id bigserial pk
  actor_id uuid references profiles
  action text not null            -- e.g. 'task.created', 'employee.approved', 'completion.undone'
  entity text not null
  entity_id text
  details jsonb
  created_at timestamptz default now()
```

### 3.1 Database rules
- A trigger on `auth.users` insert creates the `profiles` row. If the email equals the admin email (store it in a private config table or a Postgres setting, not hard-coded in client code), set `role='admin'` and `status='active'`; otherwise `role='employee'`, `status='pending'`.
- Users can **never** change their own `role` or `status` (enforce with RLS + a trigger).
- Completions are created through a **Postgres function or server action** that sets `completed_by = auth.uid()`, `completed_at = now()`, computes `store_date` in the store timezone, and copies the snapshots. The client never sends the timestamp or the user id.
- Use a helper `is_admin()` SQL function (security definer, stable) inside RLS policies.

### 3.2 RLS policies (summary)
| Table | Employee (active) | Admin |
|---|---|---|
| profiles | read own row | read/update all |
| store_settings | read | read/update |
| checklists, tasks | read non-archived | full |
| task_completions | read all for today (to see what's done), insert own, undo own within `undo_minutes` | full, including undo any |
| audit_log | none | read |

Write SQL tests (or Playwright tests) proving an employee cannot read other users' profiles, change their role, insert a completion for someone else, or edit tasks.

---

## 4. UI and design direction (premium)

The app is used on a tablet at the counter, often quickly, by busy staff. It must feel calm, fast and premium, not like a generic template.

- **Palette (design tokens as CSS variables, light + dark):** deep teal ink `#12343B`, soft paper background `#F6F7F3`, saffron accent `#E8A317`, success `#2F8F5B`, late `#D9822B`, missed `#C0392B`. Define them in Tailwind theme / shadcn CSS variables. Dark mode supported.
- **Type:** one clear, friendly sans family (e.g. Lexend or similar, loaded with `next/font`). Clear type scale; big, readable task names on tablets.
- **Status color** is always paired with a text label or icon (never color alone).
- **Layout:**
  - Admin: left sidebar on desktop/tablet landscape (collapsible), bottom nav on phones. Top bar with store name, date, user menu.
  - Employee: one big focused screen. Large task rows, large "Mark done" buttons, progress ring for each checklist.
- **Motion:** subtle and purposeful only: check-off confirmation animation, toast on success, skeleton loaders. Respect reduced motion.
- **Copy:** plain, sentence case, action-named buttons ("Mark done", "Approve employee", "Save changes").
- Empty states that tell the user what to do next.

---

## 5. Screens and features

### 5.1 Public (auth) pages
- `/sign-in` — email + password, "Forgot password?" link, link to Sign up.
- `/sign-up` — full name, email, phone (optional), password, confirm password. Strong password rules shown live. After sign up: "Check your email to confirm, then wait for the owner to approve your account."
- `/forgot-password` and `/reset-password` — Supabase password reset flow.
- `/auth/confirm` — handles the email confirmation link (per current Supabase SSR docs).
- `/pending` — shown to pending users. `/deactivated` — shown to deactivated users.
- After sign in: route by role. Admin → `/admin`. Active employee → `/app`.

### 5.2 Employee dashboard (`/app`)
- **Today:** tabs or cards for each active checklist (Opening, Closing, custom). Progress (e.g. 7 / 13 done). Each task row shows time, title, status badge, and either "Mark done" or "Done by Ali at 10:42 AM".
- **Mark done flow:** tap → confirm sheet (shows task, optional note field, photo upload if `requires_photo`) → save → success toast. Optimistic UI with rollback on error.
- **Undo:** own check-off within `undo_minutes`; after that, only admin can undo.
- **Realtime:** if another employee marks a task on another tablet, the list updates live (Supabase Realtime).
- **My history:** list of own completions with date, time, on time / late, and filters by date range.
- **Profile:** change name, phone, password.

### 5.3 Admin dashboard (`/admin`)
- **Overview:** today's KPIs (done, late, missed, still to do), completion % per checklist, live activity feed, "tasks overdue right now" list, 7-day trend chart, top performers.
- **Live checklists:** same view as employee but read-only plus admin undo.
- **Reports:**
  - Daily report: pick a date → every task with status, who, scheduled time, completed time, minutes late, note, photo.
  - Range report: date range + employee + checklist filters, TanStack table with sorting/search/pagination.
  - Employee scorecard: on-time %, late count, missed tasks in their shifts, per period.
  - Export CSV and PDF.
- **Employees:** list with search and status filter; approve / reject pending sign-ups; deactivate / reactivate; edit name and phone; view an employee's history. Admin account cannot be deactivated.
- **Checklists & tasks:** create/rename/reorder/disable checklists; add/edit/archive tasks (title, description, time, days of week, requires note, requires photo); drag to reorder. Editing a task never changes past report data (snapshots).
- **Settings:** store name, timezone, grace minutes, undo minutes.
- **Audit log:** every admin action and every undo, with filters.

### 5.4 Non-functional
- Works well at 768–1280px wide (tablet) and on phones.
- Lighthouse: Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95, PWA installable.
- Clear offline message if the network drops; do not lose a check-off silently (retry, or show it failed).

---

## 6. Folder structure (suggested)
```
app/
  (auth)/sign-in, sign-up, forgot-password, reset-password, pending, deactivated
  auth/confirm/route.ts
  app/            # employee area (layout checks active employee)
  admin/          # admin area (layout checks admin)
  manifest.ts
components/
  ui/             # shadcn
  admin/ employee/ shared/
lib/
  supabase/ (client.ts, server.ts, middleware.ts)
  time.ts         # store-timezone helpers, status calculation (pure, unit tested)
  validators/     # zod schemas
server/
  actions/        # server actions
  queries/        # data access
supabase/
  migrations/  seed.sql
tests/
  unit/  e2e/
```

---

## 7. Build phases

### Phase 1 — Project setup
- Create the Next.js app (latest, TypeScript, App Router, Tailwind, ESLint) following current docs.
- Add shadcn/ui, Prettier, Husky + lint-staged, Vitest, Playwright.
- Design tokens (light/dark), font, base layout, `.env.example`, `README.md`, `DECISIONS.md`, `PROGRESS.md`.
- **Done when:** `npm run dev`, `npm run lint`, `npm run typecheck`, `npm run test` all pass; a styled placeholder home page renders in light and dark.

### Phase 2 — Supabase and database
- Set up Supabase project link and local dev (Supabase CLI).
- Write migrations for all tables, triggers, `is_admin()`, the completion function, and RLS policies. Seed default settings, checklists and tasks.
- Generate TypeScript types.
- **Done when:** migrations apply cleanly from zero; RLS tests prove the rules in 3.2.

### Phase 3 — Authentication
- `@supabase/ssr` clients, session refresh in middleware/proxy (per current docs).
- Sign in, sign up, email confirm, forgot/reset password, sign out.
- Role/status routing and route protection on the server (layouts + middleware). Pending/deactivated screens.
- **Done when:** admin email lands on `/admin`; a new sign-up lands on `/pending`; an employee cannot open any `/admin` URL; E2E tests cover these.

### Phase 4 — Employee dashboard
- Today view, mark done flow (note/photo), undo window, realtime updates, my history, profile.
- `lib/time.ts` status logic with thorough unit tests (late, missed, midnight edge cases, timezone).
- **Done when:** two browsers signed in as different employees see each other's check-offs live; times are server times; tests pass.

### Phase 5 — Admin: employees, checklists, tasks, settings
- Employee approval/deactivation, checklist and task management (drag reorder, archive), settings, audit logging of every admin action.
- **Done when:** approving a pending user lets them in immediately; editing a task time does not change yesterday's report.

### Phase 6 — Admin: overview and reports
- KPI cards, charts, live activity, overdue list, daily/range reports, employee scorecards, CSV and PDF export, admin undo.
- **Done when:** report numbers match the database for seeded test data; exports open correctly.

### Phase 7 — PWA and tablet polish
- Manifest (name, icons in all required sizes, theme color, `display: standalone`), service worker, install prompt, offline message.
- Tablet ergonomics pass: touch targets, landscape layout, large text.
- Instructions in `README.md` for installing on Android and generating an APK with PWABuilder.
- **Done when:** Chrome on Android shows "Install app"; PWABuilder accepts the URL; Lighthouse targets in 5.4 are met.

### Phase 8 — Quality, security and deploy
- Full E2E suite (sign up → approve → mark done → report), accessibility checks (axe), security review (RLS, no service key in client bundle, Zod on every input, rate limits on auth per Supabase settings).
- Deploy to Netlify with environment variables; configure Supabase auth redirect URLs for production.
- Final `README.md`: setup, env vars, scripts, deploy steps, how to change the admin email.
- **Done when:** production URL works end to end on a tablet.

---

## 8. Definition of done (whole project)
- All phases complete, all tests green, zero lint/type errors.
- Only `ADMIN_EMAIL` can reach the admin dashboard.
- Every check-off records who, which task, which store date, scheduled time snapshot, and server completion time.
- Reports are correct after task edits and archives.
- Premium, consistent UI in light and dark mode on tablet and phone.
- Installable as a PWA and packageable as an APK.
