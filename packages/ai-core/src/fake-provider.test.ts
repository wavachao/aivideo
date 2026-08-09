import { storyPlanRequestFixture } from "@scenesvg/test-fixtures";
import { describe, expect, it } from "vitest";

import { AiProviderError, FakeAiProvider } from "./index.js";

describe("FakeAiProvider", () => {
  it("scripts every provider method without network access", async () => {
    const provider = new FakeAiProvider({
      scene: [{ scene: "fixture" }],
      patch: [new AiProviderError("UNAVAILABLE")],
    });

    await expect(provider.generateScene()).resolves.toEqual({
      scene: "fixture",
    });
    await expect(provider.generatePatch()).rejects.toMatchObject({
      code: "UNAVAILABLE",
    });
    expect(provider.sceneCalls).toBe(1);
    expect(provider.patchCalls).toBe(1);
    expect(provider.networkRequestCount).toBe(0);
  });

  it("returns inert defaults when scene and patch scripts are exhausted", async () => {
    const provider = new FakeAiProvider();

    await expect(provider.generateScene()).resolves.toEqual({});
    await expect(provider.generatePatch()).resolves.toEqual({});
    await expect(
      provider.generateStoryPlan(storyPlanRequestFixture),
    ).resolves.toMatchObject({ fps: 30 });
  });
});
