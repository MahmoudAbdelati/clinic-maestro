import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Injectable } from "@nestjs/common";

// The shape of the /health answer. Only these 3 fields, on purpose:
// anything more (Node version, memory, env) would help an attacker.
export interface HealthStatus {
  status: "ok";
  version: string;
  uptime: number;
}

// JSON.parse gives `unknown` data, so check its shape instead of trusting it.
function isNamedPackage(value: unknown): value is { name: string; version: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    "name" in value &&
    "version" in value &&
    typeof value.name === "string" &&
    typeof value.version === "string"
  );
}

// Walks up from `startDir`, folder by folder, to the first package.json whose
// `name` is `packageName`, and returns its version. No fixed "../../" path, so
// it works from src/health (tests), dist/health or any other build layout.
// Checking the name means it can't pick the wrong file (e.g. the root one).
// Throws a clear error if nothing matches: the app fails at startup (loud).
export function findPackageVersion(packageName: string, startDir: string): string {
  let dir = startDir;
  for (;;) {
    const file = join(dir, "package.json");
    if (existsSync(file)) {
      const pkg: unknown = JSON.parse(readFileSync(file, "utf8"));
      if (isNamedPackage(pkg) && pkg.name === packageName) return pkg.version;
    }
    const parent = dirname(dir);
    if (parent === dir) {
      throw new Error(`No package.json named "${packageName}" found above ${startDir}`);
    }
    dir = parent;
  }
}

// Read once, at startup, not on every request.
const version = findPackageVersion("@clinic/api", dirname(fileURLToPath(import.meta.url)));

@Injectable()
export class HealthService {
  // Nest creates this service once, when the app starts,
  // so this is (about) the moment the server started.
  private readonly startedAt = Date.now();

  // Liveness only: no database, no outside service.
  // The database check lives in /health/db (readiness, Day 9).
  check(): HealthStatus {
    return {
      status: "ok",
      version,
      uptime: Math.floor((Date.now() - this.startedAt) / 1000),
    };
  }
}
