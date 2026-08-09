import { describe, expect, it } from "vitest";

import { loadConfig } from "./config.js";

describe("loadConfig", () => {
  it("parses typed service configuration with local defaults", () => {
    expect(
      loadConfig({
        DATABASE_URL: "postgresql://localhost/scenesvg",
        OBJECT_STORE_ENDPOINT: "http://localhost:9000",
        OBJECT_STORE_ACCESS_KEY: "scenesvg",
        OBJECT_STORE_SECRET_KEY: "local-secret",
      }),
    ).toEqual({
      host: "127.0.0.1",
      port: 3001,
      databaseUrl: "postgresql://localhost/scenesvg",
      objectStoreEndpoint: "http://localhost:9000",
      objectStoreBucket: "scenesvg-assets",
      objectStoreAccessKey: "scenesvg",
      objectStoreSecretKey: "local-secret",
    });
  });

  it("rejects invalid ports and dependency URLs", () => {
    expect(() =>
      loadConfig({
        PORT: "70000",
        DATABASE_URL: "not-a-url",
        OBJECT_STORE_ENDPOINT: "not-a-url",
      }),
    ).toThrow();
  });
});
