import { HealthController } from "./health.controller.js";
import { HealthModule } from "./health.module.js";
import { HealthService } from "./health.service.js";

// T6: GET /health makes no database call (Neon budget + no false restarts).
// Proved by structure: nothing in the /health chain can receive a database
// service. Day 9 adds a stronger test with a fake PrismaService (called 0 times).
describe("HealthModule (T6: no database access)", () => {
  it("imports no other module, so it can't reach PrismaModule", () => {
    // @Module({ imports }) stores its list under the "imports" metadata key.
    const imports: unknown = Reflect.getMetadata("imports", HealthModule);
    expect(imports ?? []).toEqual([]);
  });

  it("HealthController depends only on HealthService", () => {
    // Also proves Nest's constructor metadata is present in tests,
    // so the next check can't pass by accident.
    const deps: unknown = Reflect.getMetadata("design:paramtypes", HealthController);
    expect(deps).toEqual([HealthService]);
  });

  it("HealthService has no constructor dependencies (not even a @Global one)", () => {
    const deps: unknown = Reflect.getMetadata("design:paramtypes", HealthService);
    expect(deps ?? []).toEqual([]);
  });
});
