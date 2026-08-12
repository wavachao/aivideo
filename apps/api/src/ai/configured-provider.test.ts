import { FakeAiProvider, OpenAiCompatibleProvider } from "@scenesvg/ai-core";
import { describe, expect, it } from "vitest";

import { createConfiguredAiProvider } from "./configured-provider.js";

describe("createConfiguredAiProvider", () => {
  it("keeps the deterministic provider available for offline development", () => {
    expect(createConfiguredAiProvider({ provider: "fake" })).toBeInstanceOf(
      FakeAiProvider,
    );
  });

  it("constructs the configured OpenAI-compatible provider", () => {
    expect(
      createConfiguredAiProvider({
        provider: "openai-compatible",
        baseUrl: "https://api.deepseek.com",
        model: "deepseek-v4-flash",
        apiKey: "provider-secret",
        timeoutMs: 60_000,
        maxTokens: 16_000,
      }),
    ).toBeInstanceOf(OpenAiCompatibleProvider);
  });
});
