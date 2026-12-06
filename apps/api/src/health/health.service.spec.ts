import { readFileSync } from "node:fs";
import { Test } from "@nestjs/testing";
import { HealthService } from "./health.service.js";

const packageJson: unknown = JSON.parse(
  readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
);

describe("HealthService", () => {
  let service: HealthService;

  beforeEach(async () => {
    // Fake clock: lets the test move time forward instead of waiting.
    // Must start before the service is created, so `startedAt` uses it too.
    vi.useFakeTimers();
    const moduleRef = await Test.createTestingModule({
      providers: [HealthService],
    }).compile();
    service = moduleRef.get(HealthService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("T1: reports status ok", () => {
    expect(service.check().status).toBe("ok");
  });

  it("T2: reports the version from apps/api/package.json", () => {
    expect(packageJson).toMatchObject({ version: service.check().version });
  });

  it("T3: reports uptime in whole seconds", () => {
    vi.advanceTimersByTime(5_700); // 5.7 s later
    expect(service.check().uptime).toBe(5); // rounded down, a whole number
  });

  it("T3: uptime starts at 0", () => {
    expect(service.check().uptime).toBe(0);
  });

  // T6 (no database call) is added on Day 9, when PrismaService exists:
  // give the module a fake PrismaService and assert GET /health calls it 0 times.
});
