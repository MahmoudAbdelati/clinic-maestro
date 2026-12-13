import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";

// The shape of the /health/db answer. Exactly 2 fields, on purpose:
// no error text, host, DB version or timing (they would help an attacker).
export type DbHealthStatus = { status: "ok"; db: "up" } | { status: "error"; db: "down" };

// Spec: wait at most 5 s (Neon may need a few seconds to wake up).
export const DB_CHECK_TIMEOUT_MS = 5_000;

// Rejects if `promise` hasn't settled after `ms`. Always clears its timer,
// so a fast answer doesn't leave a 5 s timer running in the background.
export async function withTimeout<T>(promise: PromiseLike<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`Timed out after ${ms} ms`)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

// What we log about a failure: the error's class name and, if it has one, its
// short code (e.g. "P1001", "ECONNREFUSED"). Never error.message: driver
// messages can contain the host, user or the whole connection string.
export function describeError(error: unknown): string {
  if (!(error instanceof Error)) return "non-Error value";
  const code: unknown = "code" in error ? error.code : undefined;
  return typeof code === "string" && /^[A-Z0-9_]{1,20}$/.test(code)
    ? `${error.name} (${code})`
    : error.name;
}

@Injectable()
export class DbHealthService {
  private readonly logger = new Logger(DbHealthService.name);

  constructor(private readonly prisma: PrismaService) {}

  // Readiness: can we reach the database right now?
  async check(): Promise<DbHealthStatus> {
    try {
      // Tagged template = parameterized query, never string building.
      // SELECT 1 reads no table and no data.
      await withTimeout(this.prisma.$queryRaw`SELECT 1`, DB_CHECK_TIMEOUT_MS);
      return { status: "ok", db: "up" };
    } catch (error) {
      this.logger.warn(`db check failed: ${describeError(error)}`);
      return { status: "error", db: "down" };
    }
  }
}
