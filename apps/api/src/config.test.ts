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
      ai: { provider: "fake" },
    });
  });

  it("parses an OpenAI-compatible provider without exposing it to browser config", () => {
    expect(
      loadConfig({
        DATABASE_URL: "postgresql://localhost/scenesvg",
        OBJECT_STORE_ENDPOINT: "http://localhost:9000",
        OBJECT_STORE_ACCESS_KEY: "scenesvg",
        OBJECT_STORE_SECRET_KEY: "local-secret",
        AI_PROVIDER: "openai-compatible",
        AI_BASE_URL: "https://api.deepseek.com",
        AI_MODEL: "deepseek-v4-flash",
        AI_API_KEY: "provider-secret",
        AI_TIMEOUT_MS: "90000",
        AI_MAX_TOKENS: "24000",
      }),
    ).toMatchObject({
      ai: {
        provider: "openai-compatible",
        baseUrl: "https://api.deepseek.com",
        model: "deepseek-v4-flash",
        apiKey: "provider-secret",
        timeoutMs: 90_000,
        maxTokens: 24_000,
      },
    });
  });

  it("requires complete secure configuration for remote model providers", () => {
    const common = {
      DATABASE_URL: "postgresql://localhost/scenesvg",
      OBJECT_STORE_ENDPOINT: "http://localhost:9000",
      OBJECT_STORE_ACCESS_KEY: "scenesvg",
      OBJECT_STORE_SECRET_KEY: "local-secret",
      AI_PROVIDER: "openai-compatible",
      AI_MODEL: "model-a",
    };
    expect(() => loadConfig(common)).toThrow();
    expect(() =>
      loadConfig({
        ...common,
        AI_BASE_URL: "http://models.example",
        AI_API_KEY: "provider-secret",
      }),
    ).toThrow();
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
