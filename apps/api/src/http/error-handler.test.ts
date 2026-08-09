import { afterEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { buildTestApp } from "../testing/build-test-app.js";

const apps: Awaited<ReturnType<typeof buildTestApp>>[] = [];

const ErrorEnvelopeSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    requestId: z.string(),
    details: z.record(z.string(), z.unknown()),
  }),
});

const errorOf = (body: string) =>
  ErrorEnvelopeSchema.parse(JSON.parse(body) as unknown).error;

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

describe("HTTP error envelope", () => {
  it("adds a stable request ID to successful responses", async () => {
    const app = await buildTestApp();
    apps.push(app);
    const response = await app.inject({ method: "GET", url: "/health/live" });

    expect(response.statusCode).toBe(200);
    expect(response.headers["x-request-id"]).toMatch(/^req_[0-9]{6}$/u);
  });

  it("normalizes validation and unknown-route errors", async () => {
    const app = await buildTestApp();
    apps.push(app);
    const invalid = await app.inject({
      method: "POST",
      url: "/testing/echo",
      payload: {},
    });
    const missing = await app.inject({ method: "GET", url: "/missing" });

    expect(invalid.statusCode).toBe(400);
    const invalidError = errorOf(invalid.body);
    expect(invalidError).toMatchObject({
      code: "VALIDATION_FAILED",
      message: "The request did not match the required format.",
      details: {},
    });
    expect(invalidError.requestId).toMatch(/^req_/u);
    expect(missing.statusCode).toBe(404);
    expect(errorOf(missing.body).code).toBe("ROUTE_NOT_FOUND");
    expect(errorOf(missing.body).requestId).not.toBe("");
  });

  it("redacts internal error content", async () => {
    const app = await buildTestApp();
    apps.push(app);
    const response = await app.inject({
      method: "GET",
      url: "/testing/internal",
    });

    expect(response.statusCode).toBe(500);
    expect(response.body).not.toContain("sensitive script content");
    const error = errorOf(response.body);
    expect(error).toMatchObject({
      code: "INTERNAL_ERROR",
      message: "An unexpected error occurred.",
      details: {},
    });
    expect(error.requestId).not.toBe("");
  });
});
