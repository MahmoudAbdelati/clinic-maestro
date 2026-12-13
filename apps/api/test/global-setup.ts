import { execSync } from "node:child_process";

// Runs ONCE before all e2e tests (vitest.config.e2e.ts → globalSetup).
// Brings the test database up to date with the committed migrations, the same
// "migrate deploy" that CI and production use. Needed locally because the
// db-test container keeps its data in memory and starts empty on every restart.
// Already up to date? Prisma says "No pending migrations" and changes nothing.
export default function setup(): void {
  const testDatabaseUrl = process.env.DATABASE_URL_TEST;
  if (!testDatabaseUrl) {
    throw new Error("DATABASE_URL_TEST is not set: refusing to migrate any other database");
  }
  // A fixed command with no outside input. DATABASE_URL is set explicitly for the
  // child process (it wins over .env), so only the TEST database is migrated.
  execSync("pnpm exec prisma migrate deploy", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: testDatabaseUrl },
  });
}
