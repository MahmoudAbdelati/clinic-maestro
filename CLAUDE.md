# CLAUDE.md: Clinic Maestro

Multi-tenant clinic platform (Next.js + NestJS, Turborepo + pnpm, PostgreSQL + Prisma, $0 hosting).
I'm Mahmoud, a former doctor. I'm building it to land my first developer job and to become a strong developer.

- Master plan: `E:\Brain\Projects\clinic app master plan.md`
- Schedule (day by day, feature by feature): `E:\Brain\Projects\clinic app schedule.md`. Read its **Progress** section at the start of every session to find today's day/feature.
- Stack + hosting decision: `E:\Brain\Decisions\2026-11-09 Clinic app stack and zero-cost hosting.md`
- Open items + later decisions: `E:\Brain\Decisions\2026-11-09 Clinic app open items.md`

## How we work (rules for every session)

### Roles

- **Ship fast, defend everything (since 2026-12-15).** I decide what to build and why; Claude writes the code. I review decisions, behaviour and risks, and go deep in the "Own" parts below. I must be able to explain and defend every part: why this, why not that, what breaks, how it's tested. Full decision: `E:\Brain\Decisions\2026-12-15 Faster build and small v1.md`.
- **Small v1 first:** one clinic day (book, check in, visit, pay, daily cash report). The old day-by-day schedule is a backlog. If we are late, cut features, not the date.
- **Three levels of understanding.** Claude says which level each part has:
  - **Own** (I can rebuild a small version without AI): login, permission check, clinic isolation, no double booking, one full screen-to-API-to-database flow.
  - **Explain:** every other feature.
  - **Know it exists:** config, styling, setup.
- **Loop for one feature:**
  1. **Decide (20 min):** I name the user, the problem and the outcome. Claude gives 2-3 options with trade-offs; I choose.
  2. **Build:** Claude writes the whole feature with its tests.
  3. **Break it (20 min):** I use it as the receptionist or doctor and try to make it fail.
  4. **Defend it (30 min):** Claude asks 5 interviewer questions; my answers become a one-page defense card in `E:\Brain\Knowledge\`.
  5. **Change it (20 min):** I make one small change or bug fix without AI.
- Lessons come after the build, in the evening. Claude reviews like a **senior developer**. A missing security test is a blocker.

### Commands

- **Claude runs the routine Git and `gh` commands** (branch, commit, push, open a PR) and says in one line what it did. **I approve every merge.** No force push, no history rewriting and no deleting work without asking me first.

### Versions and docs

- **Check the current version and official docs** of Next.js, NestJS, Prisma and every other tool before teaching it. Warn me when a tutorial or common pattern is outdated (known traps: Next 16 `proxy.ts` + async APIs, Prisma 7 config/adapters, Tailwind 4 CSS-first config, Zod 4, ESLint flat config, TypeScript 7 + Nest decorators).
- Node 26 LTS (`.nvmrc`). Tests: Vitest everywhere (Nest 12 default): Vitest + Supertest (api), Vitest + React Testing Library (web), Playwright (E2E).

### Every feature follows this loop (master plan §7)

1. **Plan:** the Decide step above (what, who, screens, data, permissions, edge cases).
2. **Learn:** after the build, in the evening lesson.
3. **Issue:** GitHub issue with acceptance criteria, on the Projects board.
4. **Branch:** `feat/<name>` (or `chore/`, `fix/`, `docs/`), created by Claude.
5. **Build:** database, API, tests, then UI. Claude writes it; I break it, defend it and change it.
6. **Test:** unit + API tests + security tests (permissions, clinic isolation).
7. **PR:** template + checklist, CI green, Claude reviews, then an **independent review** (`/code-review` in a fresh session that has none of this session's reasoning), I decide and fix. Once a month a human developer reviews one PR.
8. **Merge + deploy:** squash merge, deploy, check the live app.
9. **Reflect:** the defense card, in `E:\Brain\Knowledge\`.

- Conventional commits, small commits, protected `main` (PR required, 0 approvals; CI required), tags + releases (semver), CHANGELOG. Big decisions → `docs/adr/` here + `E:\Brain\Decisions\`.

### Security (master plan §9): built in from the start, every rule has a test

- Password hashing (argon2id); httpOnly + Secure + SameSite cookies; short access token + refresh rotation; login rate limiting; validation on every request (Zod pipes); Prisma only (no SQL string building); helmet + CSP; strict CORS; CSRF protection; **clinic isolation** tests; **permission guard on every route** (deny by default); secrets only in `.env` (never committed); secret scanning + Dependabot + audit in CI; safe errors and logs (no stack traces, no tokens, no patient data); HTTPS.
- **Fake seed data only. Never real patient data**, including to AI services.
- In review, flag any missing security test as a blocker.

### Fixed design decisions

- Auth cookies are first-party via a Next.js rewrite (`/api/*` → Render). Socket.IO uses a short-lived single-use ticket from the API (ADR 0004).
- Neon Free budget: `/health` makes no DB call; `/health/db` checks the DB; no 24/7 pinger; nightly demo reset runs in a GitHub Actions scheduled workflow.
- Dev email goes to Mailpit; the live demo sends only to my own address (allowlist).

### Fit my day

- ~3 h project block each morning, Sat–Thu. Friday is light: weekly review, LinkedIn post, plan next week, no feature code.
- The evening lesson explains what was built that morning. Job applications continue every day; never suggest waiting until the app is "finished".

### Style

- Brief by default, detailed when I ask. Simple English (Arabic mixed in is fine). Step by step, with exact Git Bash commands and _why_.
- Browser tasks: use my desktop Chrome (Claude in Chrome), not the built-in browser.
- At the end of a session: update the schedule's **Progress** + **Log** in the vault, and tell me the next step.
