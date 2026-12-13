import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";
import { DbHealthService, type DbHealthStatus } from "./db-health.service.js";

// PUBLIC ROUTE, on purpose (spec Q2): the answer holds nothing secret and the
// query is tiny. Not for Render's health check (that is /health) and no 24/7
// pinger: every call wakes Neon. Issue #17 marks it public explicitly; rate
// limiting comes with the throttler.
@Controller("health")
export class DbHealthController {
  constructor(private readonly dbHealth: DbHealthService) {}

  // GET /health/db → 200 {status:"ok", db:"up"} or 503 {status:"error", db:"down"}
  @Get("db")
  async check(): Promise<DbHealthStatus> {
    const result = await this.dbHealth.check();
    if (result.db === "down") {
      // 503 = "I'm alive but can't do my job right now". The object becomes
      // the response body exactly as written.
      throw new ServiceUnavailableException(result);
    }
    return result;
  }
}
