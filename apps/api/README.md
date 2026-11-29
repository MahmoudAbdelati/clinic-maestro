# @clinic/api

The Clinic Maestro API: business rules, permissions and data. NestJS 12 (ESM) + Vitest + Supertest.

- Runs on http://localhost:4000 (`PORT` overrides it in production).
- Start it from the repo root with `pnpm dev` (starts web, api and the shared package together).
- Imports schemas from `@clinic/shared`.
- Unit tests: `pnpm --filter @clinic/api test`. End-to-end tests: `pnpm --filter @clinic/api test:e2e`.
- Lint, format and typecheck run from the repo root: see the root `package.json` scripts.
