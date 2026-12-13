import { Test } from "@nestjs/testing";
import { type INestApplication, Logger } from "@nestjs/common";
import request from "supertest";
import { App } from "supertest/types.js";
import { AppModule } from "./../src/app.module.js";
import { PrismaService } from "./../src/prisma/prisma.service.js";

// Boots the whole AppModule (optionally with PrismaService swapped for a fake).
async function bootApp(fakePrisma?: unknown): Promise<INestApplication<App>> {
  let builder = Test.createTestingModule({ imports: [AppModule] });
  if (fakePrisma !== undefined) {
    builder = builder.overrideProvider(PrismaService).useValue(fakePrisma);
  }
  const app = (await builder.compile()).createNestApplication<INestApplication<App>>();
  await app.init();
  return app;
}

// Hide the "db check failed" warning only in tests that EXPECT the DB to fail.
// T1 keeps it visible: if T1 fails, the warning says why (e.g. ECONNREFUSED
// = the db-test container isn't running: docker compose up -d --wait).
function silenceExpectedWarnings() {
  vi.spyOn(Logger.prototype, "warn").mockImplementation(() => {});
}
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("GET /health/db (e2e)", () => {
  // Real database: the db-test container (DATABASE_URL is set to
  // DATABASE_URL_TEST by vitest.config.e2e.ts, never the dev database).
  it("T1: database up → 200, exactly {status: 'ok', db: 'up'}", async () => {
    const app = await bootApp();
    try {
      const res = await request(app.getHttpServer()).get("/health/db").expect(200);
      expect(res.body).toStrictEqual({ status: "ok", db: "up" });
    } finally {
      await app.close();
    }
  });

  it("T2: database fails → 503, exactly {status: 'error', db: 'down'}", async () => {
    silenceExpectedWarnings();
    const failingPrisma = { $queryRaw: () => Promise.reject(new Error("connection refused")) };
    const app = await bootApp(failingPrisma);
    try {
      const res = await request(app.getHttpServer()).get("/health/db").expect(503);
      expect(res.body).toStrictEqual({ status: "error", db: "down" });
    } finally {
      await app.close();
    }
  });

  // Slow on Windows (a refused local connection takes ~2 s there), so a longer limit.
  it("T6: DATABASE_URL points to a closed port → app still starts, /health 200, /health/db 503", async () => {
    silenceExpectedWarnings();
    vi.stubEnv("DATABASE_URL", "postgresql://clinic:not-used@127.0.0.1:1/none");
    const app = await bootApp();
    try {
      await request(app.getHttpServer()).get("/health").expect(200);
      const res = await request(app.getHttpServer()).get("/health/db").expect(503);
      expect(res.body).toStrictEqual({ status: "error", db: "down" });
    } finally {
      await app.close();
    }
  }, 15_000);
});

describe("GET /health makes no database call (e2e)", () => {
  // T5 (Day 8 carry-over): a fake PrismaService that records EVERY property
  // read or method call on it. Any DB use, of any kind, would show up here.
  it("T5: answering /health touches PrismaService 0 times", async () => {
    silenceExpectedWarnings();
    const touched: PropertyKey[] = [];
    const recordingPrisma = new Proxy(
      {},
      {
        get(_target, property) {
          touched.push(property);
          return undefined;
        },
      },
    );
    const app = await bootApp(recordingPrisma);
    try {
      touched.length = 0; // ignore Nest's own startup checks (lifecycle hooks)
      await request(app.getHttpServer()).get("/health").expect(200);
      expect(touched).toEqual([]);

      // Control: the recorder really works, so the check above can't pass by accident.
      await request(app.getHttpServer()).get("/health/db").expect(503);
      expect(touched).toContain("$queryRaw");
    } finally {
      await app.close();
    }
  });
});
