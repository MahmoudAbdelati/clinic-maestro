import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Walks up, folder by folder, to the repo root: the folder that holds
// pnpm-workspace.yaml. Returns undefined if there is none (e.g. a copied dist/).
// No fixed "../../" path, so it works from src/ (tests) and dist/ (built app).
export function findRepoRoot(startDir: string): string | undefined {
  let dir = startDir;
  for (;;) {
    if (existsSync(join(dir, "pnpm-workspace.yaml"))) return dir;
    const parent = dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}

// Loads the one repo-root .env into process.env, if that file exists.
// Locally: yes (shared with docker-compose.yml). CI and Render: no file, the
// platform sets the variables, so nothing happens. Variables that are already
// set win over the file (Node's rule), so a test or CI value is never replaced.
export function loadRootEnv(startDir = dirname(fileURLToPath(import.meta.url))): void {
  const root = findRepoRoot(startDir);
  if (root === undefined) return;
  const file = join(root, ".env");
  if (existsSync(file)) process.loadEnvFile(file);
}
