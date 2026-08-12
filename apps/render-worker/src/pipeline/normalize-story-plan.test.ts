import type { StoryPlan } from "@scenesvg/schema";
import { describe, expect, it } from "vitest";

import {
  normalizeStoryPlanDuration,
  synchronizeSceneDurations,
} from "./normalize-story-plan.js";

const plan: StoryPlan = {
  id: "plan",
  audience: "产品团队",
  goal: "讲清价值",
  language: "zh-CN",
  fps: 30,
  targetDurationFrames: 300,
  sourceFacts: [
    { id: "fact", text: "结构化视频可稳定导出。", needsVerification: false },
  ],
  scenes: [
    {
      id: "scene-a",
      purpose: "Hook",
      screenText: "开场",
      narration: "第一段",
      visualStructure: "hook-title",
      durationFrames: 100,
      sourceFactIds: ["fact"],
      locked: false,
    },
    {
      id: "scene-b",
      purpose: "Evidence",
      screenText: "证据",
      narration: "第二段",
      visualStructure: "kpi",
      durationFrames: 100,
      sourceFactIds: ["fact"],
      locked: false,
    },
  ],
};

describe("story plan timing", () => {
  it("normalizes model pacing to the exact requested frame total", () => {
    const normalized = normalizeStoryPlanDuration({
      ...plan,
      targetDurationFrames: 301,
    });
    expect(
      normalized.scenes.map(({ durationFrames }) => durationFrames),
    ).toEqual([151, 150]);
    expect(
      normalized.scenes.reduce((sum, scene) => sum + scene.durationFrames, 0),
    ).toBe(301);
  });

  it("never truncates narration audio when synchronizing scenes", () => {
    const synchronized = synchronizeSceneDurations(plan, [4, 12]);
    expect(
      synchronized.scenes.map(({ durationFrames }) => durationFrames),
    ).toEqual([120, 360]);
    expect(synchronized.targetDurationFrames).toBe(480);
  });

  it("rejects mismatched narration results", () => {
    expect(() => synchronizeSceneDurations(plan, [4])).toThrow(
      "NARRATION_SCENE_MISMATCH",
    );
  });
});
