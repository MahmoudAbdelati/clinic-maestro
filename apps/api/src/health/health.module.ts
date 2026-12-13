import { Module } from "@nestjs/common";
import { HealthController } from "./health.controller.js";
import { HealthService } from "./health.service.js";

// No imports on purpose: /health must not reach the database.
// /health/db lives in DbHealthModule, the only health module that imports PrismaModule.
@Module({
  controllers: [HealthController],
  providers: [HealthService],
})
export class HealthModule {}
