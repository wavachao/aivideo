import {
  ProjectSchema,
  StoryPlanSchema,
  type StoryPlan,
} from "@scenesvg/schema";
import {
  createMinimalProject,
  storyPlanProviderFixture,
} from "@scenesvg/test-fixtures";
import { describe, expect, it } from "vitest";

import {
  AiProviderError,
  FakeAiProvider,
  SceneGenerationService,
} from "./index.js";

const plan = (): StoryPlan => StoryPlanSchema.parse(storyPlanProviderFixture);

describe("SceneGenerationService", () => {
  it("creates a ProjectSchema-valid scene from a supported template", async () => {
    const provider = new FakeAiProvider({
      scene: [
        {
          templateId: "hook-title",
          slots: {
            eyebrow: "STRUCTURED",
            title: "Editable by design",
            subtitle: "One source of truth",
          },
        },
      ],
    });
    const result = await new SceneGenerationService(provider).generate({
      project: createMinimalProject(),
      storyPlan: plan(),
      sceneId: "scene-hook",
    });

    expect(result.status).toBe("ready");
    if (result.status !== "ready") throw new Error("Expected ready scene.");
    expect(result.scene.templateId).toBe("hook-title");
    expect(ProjectSchema.safeParse(result.project).success).toBe(true);
  });

  it("preserves a user-locked scene without invoking the provider", async () => {
    const project = createMinimalProject();
    const provider = new FakeAiProvider();
    const storyPlan = plan();
    const first = storyPlan.scenes[0];
    if (first === undefined) throw new Error("Fixture is empty.");
    storyPlan.scenes[0] = {
      ...first,
      id: "scene-1",
      locked: true,
    };

    const result = await new SceneGenerationService(provider).generate({
      project,
      storyPlan,
      sceneId: "scene-1",
    });

    if (result.status !== "ready") throw new Error("Expected ready scene.");
    expect(result.scene).toEqual(project.scenes[0]);
    expect(provider.sceneCalls).toBe(0);
  });

  it.each([
    { templateId: "not-supported", slots: { title: "Unsafe" } },
    { templateId: "hook-title", slots: {} },
  ])("uses a safe template after two invalid responses", async (invalid) => {
    const provider = new FakeAiProvider({ scene: [invalid, invalid] });
    const result = await new SceneGenerationService(provider).generate({
      project: createMinimalProject(),
      storyPlan: plan(),
      sceneId: "scene-hook",
    });

    expect(result).toMatchObject({
      status: "ready",
      warning: "SAFE_TEMPLATE_FALLBACK",
      scene: { templateId: "hook-title" },
    });
    if (result.status !== "ready") throw new Error("Expected fallback scene.");
    expect(provider.sceneCalls).toBe(2);
  });

  it("fails stably when the requested story scene is missing", async () => {
    const provider = new FakeAiProvider();
    const result = await new SceneGenerationService(provider).generate({
      project: createMinimalProject(),
      storyPlan: plan(),
      sceneId: "scene-missing",
    });

    expect(result).toEqual({
      sceneId: "scene-missing",
      status: "failed",
      reason: "STORY_SCENE_NOT_FOUND",
    });
    expect(provider.sceneCalls).toBe(0);
  });

  it("replaces an unlocked existing scene and removes stale overrides", async () => {
    const project = createMinimalProject();
    project.layoutOverrides = [
      { compositionId: "composition-1", nodeId: "rect-1", props: { x: 40 } },
    ];
    const storyPlan = plan();
    const first = storyPlan.scenes[0];
    if (first === undefined) throw new Error("Fixture is empty.");
    storyPlan.scenes[0] = { ...first, id: "scene-1", locked: false };
    const provider = new FakeAiProvider({
      scene: [
        {
          templateId: "hook-title",
          slots: { eyebrow: "Hook", title: "Replacement" },
        },
      ],
    });

    const result = await new SceneGenerationService(provider).generate({
      project,
      storyPlan,
      sceneId: "scene-1",
    });

    expect(result.status).toBe("ready");
    if (result.status !== "ready") throw new Error("Expected ready scene.");
    expect(
      result.project.scenes.filter(({ id }) => id === "scene-1"),
    ).toHaveLength(1);
    expect(result.project.layoutOverrides).toEqual([]);
  });

  it("returns a stable failure when the provider is unavailable", async () => {
    const provider = new FakeAiProvider({
      scene: [new AiProviderError("UNAVAILABLE")],
    });

    await expect(
      new SceneGenerationService(provider).generate({
        project: createMinimalProject(),
        storyPlan: plan(),
        sceneId: "scene-hook",
      }),
    ).resolves.toMatchObject({
      sceneId: "scene-hook",
      status: "failed",
      reason: "AI_PROVIDER_FAILED",
    });
  });

  it("enriches sparse model slots with story-grounded visual copy", async () => {
    const provider = new FakeAiProvider({
      scene: [
        {
          templateId: "process",
          slots: { title: "A sparse process" },
        },
      ],
    });
    const result = await new SceneGenerationService(provider).generate({
      project: createMinimalProject(),
      storyPlan: plan(),
      sceneId: "scene-hook",
    });

    expect(result.status).toBe("ready");
    if (result.status !== "ready") throw new Error("Expected ready scene.");
    const renderedCopy = result.scene.nodes
      .filter((node) => node.type === "text")
      .map((node) => node.props.text)
      .join(" ");
    expect(renderedCopy).toContain("Editable by design");
    expect(renderedCopy).not.toMatch(/步骤\s*\d/u);
  });

  it.each(["comparison", "timeline", "icon-grid", "quote", "cta"] as const)(
    "fills every essential visual region for a sparse %s response",
    async (templateId) => {
      const provider = new FakeAiProvider({
        scene: [{ templateId, slots: {} }],
      });
      const result = await new SceneGenerationService(provider).generate({
        project: createMinimalProject(),
        storyPlan: plan(),
        sceneId: "scene-hook",
      });

      expect(result.status).toBe("ready");
      if (result.status !== "ready") throw new Error("Expected ready scene.");
      expect(result.scene.templateId).toBe(templateId);
      expect(
        result.scene.nodes.filter((node) => node.type === "text").length,
      ).toBeGreaterThanOrEqual(4);
    },
  );

  it("preserves complete model-authored visual slots", async () => {
    const provider = new FakeAiProvider({
      scene: [
        {
          templateId: "process",
          slots: {
            title: "A complete process",
            subtitle: "Three precise stages",
            item1: "Discover",
            item2: "Design",
            item3: "Deliver",
          },
        },
      ],
    });
    const result = await new SceneGenerationService(provider).generate({
      project: createMinimalProject(),
      storyPlan: plan(),
      sceneId: "scene-hook",
    });

    expect(result.status).toBe("ready");
    if (result.status !== "ready") throw new Error("Expected ready scene.");
    const text = result.scene.nodes
      .filter((node) => node.type === "text")
      .map((node) => node.props.text);
    expect(text).toEqual(
      expect.arrayContaining(["Discover", "Design", "Deliver"]),
    );
  });
});
