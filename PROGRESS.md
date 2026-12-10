# Progress

## Phase 1 — Project setup (complete, awaiting review)

### What was built

- Next.js 16.5 app (App Router, TypeScript strict, Tailwind 4) with ESLint, Prettier, Husky and lint-staged.
- shadcn/ui (base-nova) with button, card, badge, progress and sonner.
- Brand design tokens in `app/globals.css` for light and dark: teal ink, soft paper, saffron, success, late and missed. Reduced-motion is respected globally.
- Lexend font via `next/font`, theme provider with system default, and a theme toggle with a 44px touch target.
- Placeholder home page showing the header, the Phase 1 badge and a sample progress card. Its sign-in button is disabled until Phase 3.
- Testing: Vitest (4 unit tests: `cn`, and the theme toggle against the real provider) and Playwright (4 smoke tests across desktop and tablet widths). Vitest uses the `vmThreads` pool for the reason in DECISIONS.md.
- Support files: `.env.example`, `README.md`, `DECISIONS.md`, and a git repository on `main`.

### How to test manually

1. `npm install`, then `npm run dev` and open http://localhost:3000.
2. Click the Dark/Light button in the header. The colours should switch and the label and aria-label should update.
3. Change your OS theme. With the default "system" setting the page should follow it.
4. Resize to 768–1280px wide. The layout should stay tidy.
5. Run `npm run lint`, `npm run typecheck`, `npm run test`, `npm run test:e2e`. All should pass.

### Open questions

- The Phase 1 "Done when" lists `npm run test`. It passes with the Vitest `vmThreads` workaround described in DECISIONS.md.
- A stray folder `e:\Projects\sop-tmp` is left from scaffolding. The auto-mode permission check blocked deleting it, so please remove it manually. It is not part of the project.
- An auto-generated `AGENTS.md` from the scaffold was discarded. Your original `AGENTS.md` was accidentally rewritten by Prettier during formatting. I restored it from the original text and added it to `.prettierignore`. Please check it matches your original.

Waiting for "continue" before starting Phase 2.
