import { describe, expect, it } from "vitest";
import { apiWorld } from "./helpers.ts";
import { request } from "./http.ts";

describe("GET /api/health", () => {
  it("reports the service and the database, without an acting person", async () => {
    const w = await apiWorld();
    const res = await request(w.app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", service: "asterion-nexus", database: "mongodb" });
  });

  it("answers an unknown path with a JSON 404 once the acting person is known, and 401 before", async () => {
    const w = await apiWorld();
    expect((await request(w.app).get("/api/nope")).status).toBe(401);
    const res = await w.as("nx-dilini").get("/api/nope");
    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/No endpoint GET \/api\/nope/);
  });

  it("answers a body that is not JSON with 400", async () => {
    const w = await apiWorld();
    const res = await w.as("nx-dilini").post("/api/assignments", "{not json" as unknown as object);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Request body is not valid JSON");
  });
});
