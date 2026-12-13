import { Module } from "@nestjs/common";
import { PrismaModule } from "../prisma/prisma.module.js";
import { DbHealthController } from "./db-health.controller.js";
import { DbHealthService } from "./db-health.service.js";

// Separate from HealthModule on purpose: HealthModule (GET /health) imports
// nothing, so it can't reach the database. Only this module imports PrismaModule.
@Module({
  imports: [PrismaModule],
  controllers: [DbHealthController],
  providers: [DbHealthService],
})
export class DbHealthModule {}
