import { Controller, Get } from "@nestjs/common";
import { HealthService, type HealthStatus } from "./health.service.js";

// PUBLIC ROUTE, on purpose: the one exception to "deny by default".
// Render's health checker cannot log in. Safe because the answer holds
// nothing secret (see HealthStatus). When the permission guard arrives,
// mark this route public explicitly instead of removing this comment.
@Controller("health")
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  check(): HealthStatus {
    return this.healthService.check();
  }
}
