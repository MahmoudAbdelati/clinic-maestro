import { Module } from "@nestjs/common";
import { PrismaService } from "./prisma.service.js";

// Not @Global, on purpose: a module that needs the database must write
// imports: [PrismaModule]. So "who can touch the DB?" is visible in each module,
// and tests can check it (HealthModule imports nothing, so /health can't).
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
