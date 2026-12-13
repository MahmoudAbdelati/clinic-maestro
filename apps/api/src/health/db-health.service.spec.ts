import { Logger } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { PrismaService } from "../prisma/prisma.service.js";
import { DbHealthService } from "./db-health.service.js";

// $queryRaw is called as a tagged template: (stringParts, ...values).
type QueryRaw = (strings: TemplateStringsArray, ...values: unknown[]) => Promise<unknown>;

// A fake PrismaService with only the one method DbHealthService uses, handed
// to Nest in place of the real one. No database is needed for these unit tests.
async function makeService(queryRaw: QueryRaw) {
  const fakePrisma = { $queryRaw: vi.fn<QueryRaw>(queryRaw) };
  const moduleRef = await Test.createTestingModule({
    providers: [DbHealthService, { provide: PrismaService, useValue: fakePrisma }],
  }).compile();
  return { service: moduleRef.get(DbHealthService), fakePrisma };
}

// Catch everything Nest's Logger would print, at every level, and keep it quiet.
function spyOnAllLogs() {
  const levels = ["log", "error", "warn", "debug", "verbose", "fatal"] as const;
  return levels.map((level) => vi.spyOn(Logger.prototype, level).mockImplementation(() => {}));
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("DbHealthService", () => {
  it("T7: runs exactly one query, SELECT 1, with no interpolated values", async () => {
    const { service, fakePrisma } = await makeService(() => Promise.resolve([{ "?column?": 1 }]));

    await expect(service.check()).resolves.toEqual({ status: "ok", db: "up" });

    expect(fakePrisma.$queryRaw).toHaveBeenCalledOnce();
    const [strings, ...values] = fakePrisma.$queryRaw.mock.calls[0];
    expect(Array.from(strings)).toEqual(["SELECT 1"]);
    expect(values).toEqual([]);
  });

  // One case per path through describeError(), so a leak on ANY path fails a test.
  // (The first version had only the "with code" case: breaking the other path
  // went unnoticed. Found by breaking the code on purpose.)
  const leakyMessage =
    "connect ECONNREFUSED postgresql://clinic:FAKE_SECRET@db.fake-host.internal:5432/clinic";
  it.each([
    [
      "an error with a short code",
      Object.assign(new Error(leakyMessage), { code: "ECONNREFUSED" }),
    ],
    ["an error with no code", new Error(leakyMessage)],
    [
      "an error whose 'code' is not a short code",
      Object.assign(new Error(leakyMessage), { code: leakyMessage }),
    ],
    ["a thrown non-Error value", leakyMessage],
  ])("T3: %s → no URL, password or host in the answer or the logs", async (_case, leaky) => {
    const logSpies = spyOnAllLogs();
    const { service } = await makeService(() => Promise.reject(leaky));

    const result = await service.check();

    expect(result).toEqual({ status: "error", db: "down" });
    const logged = JSON.stringify(logSpies.flatMap((spy) => spy.mock.calls));
    // Something WAS logged, so the checks below can't pass by logging nothing.
    expect(logged).toContain("db check failed");
    for (const text of [JSON.stringify(result), logged]) {
      expect(text).not.toContain("FAKE_SECRET");
      expect(text).not.toContain("postgresql://");
      expect(text).not.toContain("fake-host");
    }
  });

  it("T4: a database that never answers → still waiting at 4.9 s, 'down' at 5 s", async () => {
    spyOnAllLogs();
    const { service } = await makeService(() => new Promise(() => {})); // never settles
    // Fake clock: Vitest moves time forward on command instead of really waiting.
    vi.useFakeTimers();

    let result: unknown;
    void service.check().then((value) => {
      result = value;
    });

    await vi.advanceTimersByTimeAsync(4_900);
    expect(result).toBeUndefined();

    await vi.advanceTimersByTimeAsync(100);
    expect(result).toEqual({ status: "error", db: "down" });
  });
});
