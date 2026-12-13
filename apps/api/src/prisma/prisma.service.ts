import { Injectable, type OnModuleDestroy } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";

// The one database client for the whole API. Nest creates it once (singleton),
// and every service that needs the DB gets this same object injected.
// It IS a PrismaClient, so callers write this.prisma.organization.findMany(), etc.
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    // Missing config is a setup mistake, not an outage: stop the app at startup (loud).
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is not set");
    }
    super({
      // Prisma 7: queries go through a driver adapter (here node-postgres, "pg").
      adapter: new PrismaPg({
        connectionString,
        // pg's default is 0 = wait forever for a connection. Give up after 5 s,
        // the same limit as /health/db (Neon may need a few seconds to wake up).
        connectionTimeoutMillis: 5_000,
        // Postgres itself cancels any query that runs longer than 5 s, which frees
        // its pool connection. Without it, a hung query keeps the connection busy
        // even after we stop waiting, and ~10 of them (the pool size) block the
        // whole API. Applies to every query: a slow report can raise it locally.
        statement_timeout: 5_000,
      }),
    });
  }

  // No $connect() at startup, on purpose (spec: the API starts even if the DB is
  // down). The pool opens a connection on the first query instead.

  // Called by Nest when the app shuts down (needs app.enableShutdownHooks() in main.ts):
  // closes the pool so connections aren't left open on the database.
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
