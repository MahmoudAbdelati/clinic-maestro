import { Module } from "@nestjs/common";
import { AppController } from "./app.controller.js";
import { AppService } from "./app.service.js";
import { DbHealthModule } from "./health/db-health.module.js";
import { HealthModule } from "./health/health.module.js";

@Module({
  imports: [HealthModule, DbHealthModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
