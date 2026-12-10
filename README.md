# Store SOP

Opening and closing SOP checklists for a restaurant. Staff tick off each task on a
tablet; the owner sees who completed each task and when. See [AGENTS.md](AGENTS.md)
for the full product brief and [PROGRESS.md](PROGRESS.md) for the current phase.

## Requirements

- Node.js 24 LTS or newer (developed on Node 24.20)
- npm 12 or newer

## Setup

```bash
npm install
cp .env.example .env.local   # then fill in the values (Neon and Better Auth values are needed from Phase 2)
npm run dev                  # http://localhost:3000
```

## Environment variables

| Name                   | Purpose                                              | Browser-visible |
| ---------------------- | ---------------------------------------------------- | --------------- |
| `DATABASE_URL`         | Neon Postgres connection string. Server only.        | no              |
| `BETTER_AUTH_SECRET`   | Signs Better Auth sessions. Long random value.       | no              |
| `BETTER_AUTH_URL`      | Public base URL of the app                           | no              |
| `NEXT_PUBLIC_APP_URL`  | Same base URL, safe for the browser                  | yes             |
| `ADMIN_EMAIL`          | The one account that always gets the admin dashboard | no              |
| `NEXT_PUBLIC_APP_NAME` | Name shown in the header and page titles             | yes             |

## Scripts

| Script                            | What it does                                                     |
| --------------------------------- | ---------------------------------------------------------------- |
| `npm run dev`                     | Start the dev server                                             |
| `npm run build` / `npm start`     | Production build and server                                      |
| `npm run lint`                    | ESLint (zero errors required)                                    |
| `npm run typecheck`               | TypeScript in strict mode                                        |
| `npm run test`                    | Vitest unit tests                                                |
| `npm run test:e2e`                | Playwright end-to-end tests (starts the dev server on port 3100) |
| `npm run format` / `format:check` | Prettier                                                         |

Husky runs `lint-staged` on every commit (Prettier on all staged files, ESLint on TS/TSX).

## Project layout

```
app/            Routes (App Router) and global CSS design tokens
components/ui/  shadcn/ui components (generated, editable)
components/shared/  Components used across areas (theme provider, theme toggle)
lib/            Pure helpers (utils, later time/status logic)
tests/unit/     Vitest + Testing Library
tests/e2e/      Playwright
```

## Design tokens

Colours live in `app/globals.css` as CSS variables, for light and `.dark`. The brand
palette is defined there: teal ink, soft paper, saffron accent, and the success, late and
missed status colours. Status is always shown with a text label or icon, never colour alone.

## Installing on Android and building an APK

Available from Phase 7 onward.
