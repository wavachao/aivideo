export const storyPlanRequestFixture = {
  projectId: "project-story-plan",
  sourceText:
    "SceneSVG keeps the Scene Graph as the source of truth. Every generated scene remains editable and deterministic for preview and export.",
  audience: "Product teams",
  goal: "Explain deterministic editable video",
  language: "en-US",
  fps: 30 as const,
  targetDurationFrames: 300,
};

export const storyPlanProviderFixture = {
  id: "story-fixture",
  audience: storyPlanRequestFixture.audience,
  goal: storyPlanRequestFixture.goal,
  language: storyPlanRequestFixture.language,
  fps: storyPlanRequestFixture.fps,
  targetDurationFrames: storyPlanRequestFixture.targetDurationFrames,
  sourceFacts: [
    {
      id: "fact-source",
      text: "Scene Graph is the source of truth.",
      needsVerification: false,
    },
  ],
  scenes: [
    {
      id: "scene-hook",
      purpose: "Hook" as const,
      screenText: "Editable by design",
      narration: "Start with structure, not pixels.",
      visualStructure: "hook-title",
      durationFrames: 120,
      sourceFactIds: ["fact-source"],
      locked: false,
    },
    {
      id: "scene-proof",
      purpose: "Evidence" as const,
      screenText: "One source of truth",
      narration: "Preview and export use the same project structure.",
      visualStructure: "three-point-list",
      durationFrames: 180,
      sourceFactIds: ["fact-source"],
      locked: false,
    },
  ],
};
