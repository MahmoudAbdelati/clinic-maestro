import { readFileSync } from "node:fs";
import { Injectable } from "@nestjs/common";

// The shape of the /health answer. Only these 3 fields, on purpose:
// anything more (Node version, memory, env) would help an attacker.
export interface HealthStatus {
  status: "ok";
  version: string;
  uptime: number;
}

// Read the version once, at startup, from apps/api/package.json.
// The path works from both src/health (tests) and dist/health (built app),
// because both folders are two levels below apps/api.
// JSON.parse gives `unknown` data, so check it instead of trusting it:
// if the version is missing, the app fails at startup (loud), not later.
function readVersion(): string {
  const packageJsonUrl = new URL("../../package.json", import.meta.url);
  const pkg: unknown = JSON.parse(readFileSync(packageJsonUrl, "utf8"));
  if (typeof pkg === "object" && pkg !== null && "version" in pkg) {
    if (typeof pkg.version === "string") return pkg.version;
  }
  throw new Error("apps/api/package.json has no version string");
}

const version = readVersion();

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
