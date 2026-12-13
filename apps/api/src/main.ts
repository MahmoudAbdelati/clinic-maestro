import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import { loadRootEnv } from "./config/load-root-env.js";

async function bootstrap() {
  // Before NestFactory.create: that is when PrismaService reads DATABASE_URL.
  // (Imports above run first, so no module may read process.env at import time.)
  loadRootEnv();
  const app = await NestFactory.create(AppModule);
  // On Ctrl+C or a Render redeploy (SIGTERM), run onModuleDestroy hooks,
  // e.g. PrismaService closes its database connections.
  app.enableShutdownHooks();
  // Port 4000 locally (web uses 3000). Render sets PORT in production.
  await app.listen(process.env.PORT ?? 4000);
}
await bootstrap();
