import { defineConfig } from "vitest/config";
import { loadRootEnv } from "./src/config/load-root-env.js";

// Locally: read the root .env. In CI: the workflow sets the variables.
loadRootEnv();

// Safety: e2e tests must never run against the dev database (they will create
// and delete rows). No test URL → stop before any test runs.
const testDatabaseUrl = process.env.DATABASE_URL_TEST;
if (!testDatabaseUrl) {
  throw new Error("DATABASE_URL_TEST is not set: e2e tests only run against the test database");
}

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: "./",
    include: ["**/*.e2e-spec.ts"],
    // Applies the migrations to the test database before any test runs.
    globalSetup: ["./test/global-setup.ts"],
    // The app under test reads DATABASE_URL, so point it at the test database.
    env: { DATABASE_URL: testDatabaseUrl },
  },
});
