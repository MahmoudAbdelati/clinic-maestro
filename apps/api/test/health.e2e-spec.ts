import { Test } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { App } from "supertest/types.js";
import { AppModule } from "./../src/app.module.js";

// e2e: boots the whole app (AppModule) and sends real HTTP requests
// through Supertest, so it also proves HealthModule is wired in.
describe("GET /health (e2e)", () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it("T1 + T4: answers 200 with status ok, with no login and no cookie", async () => {
    const res = await request(app.getHttpServer()).get("/health").expect(200);
    expect(res.body.status).toBe("ok");
  });

  it("T5: returns exactly status, version and uptime, nothing more", async () => {
    const res = await request(app.getHttpServer()).get("/health").expect(200);
    expect(Object.keys(res.body).toSorted()).toEqual(["status", "uptime", "version"]);
    expect(typeof res.body.version).toBe("string");
    expect(Number.isInteger(res.body.uptime)).toBe(true);
    expect(res.body.uptime).toBeGreaterThanOrEqual(0);
  });

  it("T7: POST /health is not a route (404)", async () => {
    await request(app.getHttpServer()).post("/health").expect(404);
  });
});
