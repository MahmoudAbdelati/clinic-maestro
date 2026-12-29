// Prisma CLI config (Prisma 7): where the schema and migrations live, and which DB to use.
// Read only by the CLI (prisma generate / migrate). The running API does not use this file.
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, env } from "prisma/config";

// Prisma 7 no longer reads .env by itself, so we load it ourselves.
// Locally: the one repo-root .env (shared with docker-compose.yml).
// In CI and on Render there is no .env file: variables come from the environment.
// Variables already set in the environment win over the file (Node's rule).
const rootEnvFile = resolve(import.meta.dirname, "../../.env");
if (existsSync(rootEnvFile)) {
  process.loadEnvFile(rootEnvFile);
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    // Runs only when asked: "prisma db seed". tsx runs TypeScript directly.
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // env() stops with a clear error if DATABASE_URL is missing (fail fast).
    url: env("DATABASE_URL"),
  },
});
