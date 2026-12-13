import { Test } from "@nestjs/testing";
import { PrismaModule } from "./prisma.module.js";
import { PrismaService } from "./prisma.service.js";

// Port 1 on localhost: nothing listens there. These tests never send a query,
// so no database is needed; the URL only has to look valid.
const UNUSED_DB_URL = "postgresql://user:pass@127.0.0.1:1/none";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("PrismaService", () => {
  it("T8: closing the app calls $disconnect() once (through Nest's shutdown hook)", async () => {
    vi.stubEnv("DATABASE_URL", UNUSED_DB_URL);
    const moduleRef = await Test.createTestingModule({ imports: [PrismaModule] }).compile();
    const prisma = moduleRef.get(PrismaService);
    const disconnect = vi.spyOn(prisma, "$disconnect").mockResolvedValue();

    await moduleRef.close();

    expect(disconnect).toHaveBeenCalledOnce();
  });

  it("stops at startup with a clear error when DATABASE_URL is missing", () => {
    vi.stubEnv("DATABASE_URL", "");
    expect(() => new PrismaService()).toThrow("DATABASE_URL is not set");
  });
  // "Starts even if the DB is down" is proved for real by T6 (e2e).
});
