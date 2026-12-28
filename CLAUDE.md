# CLAUDE.md: Clinic Maestro

Multi-tenant clinic platform (Next.js + NestJS, Turborepo + pnpm, PostgreSQL + Prisma, $0 hosting).

**Small v1 first:** one clinic day (book, check in, visit, pay, daily cash report). If we are late, cut features, not the date.

## Versions and docs

- **Check the current version and official docs** of Next.js, NestJS, Prisma and every other tool before using it. Known traps: Next 16 `proxy.ts` + async APIs, Prisma 7 config/adapters, Tailwind 4 CSS-first config, Zod 4, ESLint flat config, TypeScript 7 + Nest decorators.
- Node 26 LTS (`.nvmrc`). Tests: Vitest everywhere (Nest 12 default): Vitest + Supertest (api), Vitest + React Testing Library (web), Playwright (E2E).

## From issue to live

1. GitHub issue with acceptance criteria, on the Projects board, then a branch.
2. Build database, API, tests, then UI. Include unit, API and security tests (permissions, clinic isolation).
3. PR with template and checklist, CI green, then an **independent** review by a fresh subagent that gets only the PR and the project rules.
4. Squash merge after the owner's approval, deploy, check the live app.

- Conventional commits, small commits, protected `main` (PR and CI required, 0 approvals), tags and semver releases, CHANGELOG. Big decisions go in `docs/adr/`.
- No force push, no history rewriting and no deleting work without asking first.

## Security: built in from the start, every rule has a test

- Password hashing (argon2id); httpOnly + Secure + SameSite cookies; short access token + refresh rotation; login rate limiting; validation on every request (Zod pipes); Prisma only (no SQL string building); helmet + CSP; strict CORS; CSRF protection; **clinic isolation** tests; **permission guard on every route** (deny by default); secrets only in `.env` (never committed); secret scanning + Dependabot + audit in CI; safe errors and logs (no stack traces, no tokens, no patient data); HTTPS.
- **Fake seed data only. Never real patient data**, including to AI services.
- Review like a senior developer. A missing security test is a blocker.

## Fixed design decisions

- Auth cookies are first-party via a Next.js rewrite (`/api/*` → Render). Socket.IO uses a short-lived single-use ticket from the API (ADR 0004).
- Neon Free budget: `/health` makes no DB call; `/health/db` checks the DB; no 24/7 pinger; nightly demo reset runs in a GitHub Actions scheduled workflow.
- Dev email goes to Mailpit; the live demo sends only to the owner's own address (allowlist).
