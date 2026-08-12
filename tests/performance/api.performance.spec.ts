import { cpus, totalmem } from "node:os";
import { performance } from "node:perf_hooks";

import { buildApp } from "../../apps/api/src/app.js";
import { describe, expect, it } from "vitest";

import { writeReleaseReport } from "../release-report.js";

describe("API controlled-load performance budget", () => {
  it("keeps health request p95 below the regular-operation budget", async () => {
    const app = buildApp({
      health: {
        database: () => Promise.resolve(),
        objectStore: () => Promise.resolve(),
      },
    });
    await app.ready();
    const samples: number[] = [];
    for (let batch = 0; batch < 10; batch += 1) {
      const batchSamples = await Promise.all(
        Array.from({ length: 10 }, async () => {
          const started = performance.now();
          const response = await app.inject({
            method: "GET",
            url: "/health/ready",
          });
          expect(response.statusCode).toBe(200);
          return performance.now() - started;
        }),
      );
      samples.push(...batchSamples);
    }
    await app.close();
    samples.sort((left, right) => left - right);
    const p95Ms = samples[Math.floor(samples.length * 0.95)] ?? Infinity;
    expect(p95Ms).toBeLessThan(100);
    await writeReleaseReport("api-performance.json", {
      endpoint: "GET /health/ready",
      concurrency: 10,
      requests: samples.length,
      p95Ms,
      budgetMs: 100,
      hardware: {
        platform: process.platform,
        arch: process.arch,
        cpuModel: cpus()[0]?.model ?? "unknown",
        cpuCount: cpus().length,
        memoryBytes: totalmem(),
        node: process.version,
      },
    });
  });
});
