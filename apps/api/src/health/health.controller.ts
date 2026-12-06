import { Controller, Get } from "@nestjs/common";
import { HealthService, type HealthStatus } from "./health.service.js";

// PUBLIC ROUTE, on purpose: an exception to "deny by default".
// Render's health checker cannot log in. Safe because the answer holds
// nothing secret (see HealthStatus).
// Public routes today: GET /health (this, permanent) and GET / (the Day 5
// sample in AppController, temporary: remove it before the guard lands).
// When the permission guard arrives (issue #17), mark this route public
// explicitly; every other route stays denied by default.
@Controller("health")
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  check(): HealthStatus {
    return this.healthService.check();
  }
}
