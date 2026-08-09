import { StoryPlanSchema } from "@scenesvg/schema";
import { createMinimalProject } from "@scenesvg/test-fixtures";
import { describe, expect, it } from "vitest";

import { createLocalStoryPlan } from "./create-local-story-plan.js";

describe("createLocalStoryPlan", () => {
  it("creates six deterministic, source-linked scenes at the target duration", () => {
    const project = createMinimalProject();
    project.sourceFacts = [
      {
        id: "source-script",
        text: "先确认叙事。再生成画面。保留结构。支持重试。",
        needsVerification: false,
      },
    ];

    const plan = createLocalStoryPlan(project);

    expect(StoryPlanSchema.safeParse(plan).success).toBe(true);
    expect(plan.scenes).toHaveLength(6);
    expect(
      plan.scenes.every((scene) => scene.sourceFactIds[0] === "source-script"),
    ).toBe(true);
    expect(
      plan.scenes.reduce((sum, scene) => sum + scene.durationFrames, 0),
    ).toBe(plan.targetDurationFrames);
  });
});
