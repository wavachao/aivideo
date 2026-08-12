import { describe, expect, it } from "vitest";

import { parseVideoEnvironment } from "./video-config.js";

describe("parseVideoEnvironment", () => {
  it("accepts any secure OpenAI-compatible model endpoint", () => {
    expect(
      parseVideoEnvironment({
        AI_PROVIDER: "openai-compatible",
        AI_BASE_URL: "https://models.example/v1",
        AI_MODEL: "vendor/model-name",
        AI_API_KEY: "local-secret-value",
        SPEECH_PROVIDER: "edge-command",
        SPEECH_COMMAND: "/usr/local/bin/edge-tts",
        SPEECH_VOICE: "zh-CN-XiaoxiaoNeural",
      }),
    ).toEqual({
      ai: {
        baseUrl: "https://models.example/v1",
        model: "vendor/model-name",
        apiKey: "local-secret-value",
        timeoutMs: 60_000,
        maxTokens: 16_000,
      },
      speech: {
        command: "/usr/local/bin/edge-tts",
        voice: "zh-CN-XiaoxiaoNeural",
      },
    });
  });

  it("rejects fake AI, insecure remote endpoints and incomplete speech config", () => {
    expect(() => parseVideoEnvironment({ AI_PROVIDER: "fake" })).toThrow(
      "VIDEO_PROVIDER_CONFIG_INVALID",
    );
    expect(() =>
      parseVideoEnvironment({
        AI_PROVIDER: "openai-compatible",
        AI_BASE_URL: "http://models.example",
        AI_MODEL: "model",
        AI_API_KEY: "local-secret-value",
        SPEECH_PROVIDER: "edge-command",
        SPEECH_COMMAND: "edge-tts",
        SPEECH_VOICE: "zh-CN-XiaoxiaoNeural",
      }),
    ).toThrow("VIDEO_PROVIDER_CONFIG_INVALID");
  });
});
