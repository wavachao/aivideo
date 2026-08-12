import { describe, expect, it } from "vitest";

import { parseWorkerConfig } from "./config.js";

describe("parseWorkerConfig", () => {
  it("parses bounded worker settings", () => {
    expect(
      parseWorkerConfig({
        DATABASE_URL: "postgresql://localhost/scenesvg",
        RENDER_TEMP_ROOT: "/tmp/scenesvg-render",
        RENDER_CONCURRENCY: "2",
        RENDER_ORPHAN_AGE_MS: "60000",
      }),
    ).toMatchObject({ concurrency: 2, orphanAgeMs: 60_000 });
  });

  it("rejects missing or unbounded settings with a stable code", () => {
    expect(() => parseWorkerConfig({})).toThrow("WORKER_CONFIG_INVALID");
    expect(() =>
      parseWorkerConfig({
        DATABASE_URL: "postgresql://localhost/scenesvg",
        RENDER_TEMP_ROOT: "/tmp/scenesvg-render",
        RENDER_CONCURRENCY: "100",
      }),
    ).toThrow("WORKER_CONFIG_INVALID");
  });
});
