import { describe, expect, it } from "vitest";

import { StoryPlanSchema } from "./index.js";

const storyPlan = (sceneCount: number) => ({
  id: "story-1",
  audience: "Product teams",
  goal: "Explain deterministic SVG video",
  language: "zh-CN",
  fps: 30,
  targetDurationFrames: 900,
  sourceFacts: [
    {
      id: "fact-1",
      text: "Scene Graph is the project source of truth.",
      needsVerification: false,
    },
  ],
  scenes: Array.from({ length: sceneCount }, (_, index) => ({
    id: `story-scene-${String(index + 1)}`,
    purpose: index === 0 ? "Hook" : "Evidence",
    screenText: `Scene ${String(index + 1)}`,
    narration: `Narration ${String(index + 1)}`,
    visualStructure: "hook-title",
    durationFrames: 90,
    sourceFactIds: ["fact-1"],
    locked: false,
  })),
});

const firstScene = (input: ReturnType<typeof storyPlan>) => {
  const scene = input.scenes.at(0);
  if (scene === undefined) {
    throw new Error("Story fixture requires a scene.");
  }
  return scene;
};

describe("StoryPlanSchema", () => {
  it.each([2, 20])("accepts the scene-count boundary %s", (count) => {
    expect(StoryPlanSchema.parse(storyPlan(count)).scenes).toHaveLength(count);
  });

  it.each([1, 21])("rejects scene count %s", (count) => {
    expect(StoryPlanSchema.safeParse(storyPlan(count)).success).toBe(false);
  });

  it("rejects a scene that references an unknown source fact", () => {
    const input = storyPlan(2);
    firstScene(input).sourceFactIds = ["fact-missing"];
    expect(StoryPlanSchema.safeParse(input).success).toBe(false);
  });

  it("rejects duplicate IDs across facts and scenes", () => {
    const input = storyPlan(2);
    firstScene(input).id = "fact-1";
    expect(StoryPlanSchema.safeParse(input).success).toBe(false);
  });
});
