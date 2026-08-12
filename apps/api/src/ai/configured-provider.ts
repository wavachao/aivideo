import {
  FakeAiProvider,
  OpenAiCompatibleProvider,
  type AiProvider,
} from "@scenesvg/ai-core";

import type { AppConfig } from "../config.js";

export const createConfiguredAiProvider = (
  config: AppConfig["ai"],
): AiProvider =>
  config.provider === "fake"
    ? new FakeAiProvider()
    : new OpenAiCompatibleProvider({
        baseUrl: config.baseUrl,
        model: config.model,
        apiKey: config.apiKey,
        timeoutMs: config.timeoutMs,
        maxTokens: config.maxTokens,
      });
