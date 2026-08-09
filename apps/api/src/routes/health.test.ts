import { afterEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { buildTestApp } from "../testing/build-test-app.js";

const apps: Awaited<ReturnType<typeof buildTestApp>>[] = [];

const ErrorEnvelopeSchema = z.object({
  error: z.object({ code: z.string(), requestId: z.string() }),
});

const errorOf = (body: string) =>
  ErrorEnvelopeSchema.parse(JSON.parse(body) as unknown).error;

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

describe("health routes", () => {
  it("reports process liveness without checking dependencies", async () => {
    const app = await buildTestApp({
      database: async () => Promise.reject(new Error("database unavailable")),
      objectStore: async () =>
        Promise.reject(new Error("object store unavailable")),
    });
    apps.push(app);

    const response = await app.inject({ method: "GET", url: "/health/live" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: "ok" });
  });

  it("reports readiness only when both dependencies are ready", async () => {
    const ready = await buildTestApp();
    apps.push(ready);
    const response = await ready.inject({
      method: "GET",
      url: "/health/ready",
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: "ready" });
  });

  it("returns a redacted dependency failure envelope", async () => {
    const app = await buildTestApp({
      database: async () =>
        Promise.reject(new Error("postgresql://secret@database")),
    });
    apps.push(app);
    const response = await app.inject({
      method: "GET",
      url: "/health/ready",
    });

    expect(response.statusCode).toBe(503);
    expect(response.body).not.toContain("postgresql://secret");
    const error = errorOf(response.body);
    expect(error.code).toBe("DEPENDENCY_UNAVAILABLE");
    expect(error.requestId).not.toBe("");
  });
});
