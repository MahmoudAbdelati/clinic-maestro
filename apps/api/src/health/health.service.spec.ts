import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Test } from "@nestjs/testing";
import { findPackageVersion, HealthService } from "./health.service.js";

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

  it("T2: reports a semver version (like 1.2.3)", () => {
    expect(service.check().version).toMatch(/^\d+\.\d+\.\d+/);
  });

  it("T3: reports uptime in whole seconds", () => {
    vi.advanceTimersByTime(5_700); // 5.7 s later
    expect(service.check().uptime).toBe(5); // rounded down, a whole number
  });

  it("T3: uptime starts at 0", () => {
    expect(service.check().uptime).toBe(0);
  });
});

// T2: tested with its own fake folders and KNOWN values, not by reading the
// same real package.json as the code (that could never catch a wrong file).
describe("findPackageVersion", () => {
  let root: string;
  let deepDir: string;

  beforeAll(() => {
    // root/package.json        → @clinic/api 1.2.3   (the one we want)
    // root/a/package.json      → other-package 9.9.9 (must be skipped)
    // root/a/b/                → start here (no package.json)
    root = mkdtempSync(join(tmpdir(), "health-version-"));
    deepDir = join(root, "a", "b");
    mkdirSync(deepDir, { recursive: true });
    writeFileSync(
      join(root, "package.json"),
      JSON.stringify({ name: "@clinic/api", version: "1.2.3" }),
    );
    writeFileSync(
      join(root, "a", "package.json"),
      JSON.stringify({ name: "other-package", version: "9.9.9" }),
    );
  });

  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("walks up and returns the version of the package with the right name", () => {
    expect(findPackageVersion("@clinic/api", deepDir)).toBe("1.2.3");
  });

  it("throws a clear error when no package has that name", () => {
    expect(() => findPackageVersion("@clinic/missing", deepDir)).toThrow(
      'No package.json named "@clinic/missing"',
    );
  });
});
