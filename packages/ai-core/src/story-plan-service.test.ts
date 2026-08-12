import {
  storyPlanProviderFixture,
  storyPlanRequestFixture,
} from "@scenesvg/test-fixtures";
import { describe, expect, it, vi } from "vitest";

import {
  AiOutputInvalidError,
  AiProviderError,
  FakeAiProvider,
  StoryPlanService,
} from "./index.js";

const scenes = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    ...storyPlanProviderFixture.scenes[index % 2],
    id: `scene-${String(index)}`,
  }));

describe("StoryPlanService", () => {
  it("returns deterministic provider output validated by StoryPlanSchema", async () => {
    const provider = new FakeAiProvider();
    const service = new StoryPlanService(provider);

    const first = await service.generate(storyPlanRequestFixture);
    const second = await service.generate(storyPlanRequestFixture);

    expect(first).toEqual(second);
    expect(first.scenes).toHaveLength(2);
    expect(provider.networkRequestCount).toBe(0);
  });

  it.each([1, 21])("rejects provider output with %s scenes", async (count) => {
    const provider = new FakeAiProvider({
      storyPlan: [{ ...storyPlanProviderFixture, scenes: scenes(count) }],
    });

    await expect(
      new StoryPlanService(provider).generate(storyPlanRequestFixture),
    ).rejects.toBeInstanceOf(AiOutputInvalidError);
    expect(provider.storyPlanCalls).toBe(1);
  });

  it("marks a provider-invented number for verification", async () => {
    const provider = new FakeAiProvider({
      storyPlan: [
        {
          ...storyPlanProviderFixture,
          sourceFacts: [
            {
              id: "fact-invented",
              text: "Adoption increased by 42%.",
              needsVerification: false,
            },
          ],
          scenes: storyPlanProviderFixture.scenes.map((scene) => ({
            ...scene,
            sourceFactIds: ["fact-invented"],
          })),
        },
      ],
    });

    const plan = await new StoryPlanService(provider).generate(
      storyPlanRequestFixture,
    );

    expect(plan.sourceFacts[0]?.needsVerification).toBe(true);
  });

  it("marks facts when a scene introduces an unsupported number", async () => {
    const provider = new FakeAiProvider({
      storyPlan: [
        {
          ...storyPlanProviderFixture,
          scenes: storyPlanProviderFixture.scenes.map((scene, index) => ({
            ...scene,
            screenText: index === 0 ? "42% faster" : scene.screenText,
          })),
        },
      ],
    });

    const plan = await new StoryPlanService(provider).generate(
      storyPlanRequestFixture,
    );

    expect(plan.sourceFacts[0]?.needsVerification).toBe(true);
  });

  it("maps descriptive visual structures to safe semantic template IDs", async () => {
    const provider = new FakeAiProvider({
      storyPlan: [
        {
          ...storyPlanProviderFixture,
          scenes: storyPlanProviderFixture.scenes.map((scene) => ({
            ...scene,
            visualStructure: "中文视觉描述，不是可执行模板 ID",
          })),
        },
      ],
    });

    const plan = await new StoryPlanService(provider).generate(
      storyPlanRequestFixture,
    );

    expect(plan.scenes.map(({ visualStructure }) => visualStructure)).toEqual([
      "hook-title",
      "kpi",
    ]);
  });

  it.each([undefined, "not-json", { scenes: [] }])(
    "rejects malformed unknown output without retrying",
    async (output) => {
      const provider = new FakeAiProvider({ storyPlan: [output] });

      await expect(
        new StoryPlanService(provider).generate(storyPlanRequestFixture),
      ).rejects.toBeInstanceOf(AiOutputInvalidError);
      expect(provider.storyPlanCalls).toBe(1);
    },
  );

  it("retries one transient timeout and succeeds", async () => {
    const provider = new FakeAiProvider({
      storyPlan: [new AiProviderError("TIMEOUT"), storyPlanProviderFixture],
    });

    await expect(
      new StoryPlanService(provider).generate(storyPlanRequestFixture),
    ).resolves.toMatchObject({ id: storyPlanProviderFixture.id });
    expect(provider.storyPlanCalls).toBe(2);
  });

  it("does not retry a permanent provider failure", async () => {
    const provider = new FakeAiProvider({
      storyPlan: [new AiProviderError("AUTHENTICATION_FAILED")],
    });

    await expect(
      new StoryPlanService(provider).generate(storyPlanRequestFixture),
    ).rejects.toMatchObject({ code: "AUTHENTICATION_FAILED" });
    expect(provider.storyPlanCalls).toBe(1);
  });

  it("logs metadata without the full prompt or provider output", async () => {
    const record = vi.fn();
    const provider = new FakeAiProvider({
      storyPlan: [storyPlanProviderFixture],
    });
    await new StoryPlanService(provider, { record }).generate(
      storyPlanRequestFixture,
    );

    const serialized = JSON.stringify(record.mock.calls);
    const providerNarration = storyPlanProviderFixture.scenes.at(0)?.narration;
    if (providerNarration === undefined) throw new Error("Fixture is empty.");
    expect(serialized).not.toContain(storyPlanRequestFixture.sourceText);
    expect(serialized).not.toContain(providerNarration);
    expect(serialized).toMatch(/[a-f0-9]{64}/u);
  });
});
