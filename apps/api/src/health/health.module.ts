import { Module } from "@nestjs/common";
import { HealthController } from "./health.controller.js";
import { HealthService } from "./health.service.js";

// No imports on purpose: /health must not reach the database.
// Day 9 adds /health/db, which will import PrismaModule.
@Module({
  controllers: [HealthController],
  providers: [HealthService],
})
export class HealthModule {}
