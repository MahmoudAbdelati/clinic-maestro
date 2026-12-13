import { PrismaService } from "./../src/prisma/prisma.service.js";

// Real database: the test DB (vitest.config.e2e.ts sets DATABASE_URL to DATABASE_URL_TEST).
describe("PrismaService against a real database (e2e)", () => {
  let prisma: PrismaService;

  beforeAll(() => {
    prisma = new PrismaService();
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  // Review finding (PR #43): our 5 s timer only stops WAITING. This proves the
  // database itself stops the query, so its pool connection is freed.
  it("T9: a query longer than 5 s is cancelled by Postgres and stops running", async () => {
    const started = Date.now();
    await expect(prisma.$queryRaw`SELECT pg_sleep(6)`).rejects.toThrow(/statement timeout/i);
    const elapsed = Date.now() - started;
    expect(elapsed).toBeGreaterThanOrEqual(4_500);
    expect(elapsed).toBeLessThan(6_000);

    // Nothing still sleeping on the server (excluding this very query).
    const stillRunning = await prisma.$queryRaw<{ n: number }[]>`
      SELECT count(*)::int AS n FROM pg_stat_activity
      WHERE state = 'active' AND query LIKE '%pg_sleep(6)%' AND pid <> pg_backend_pid()`;
    expect(stillRunning).toEqual([{ n: 0 }]);
  }, 15_000);
});
