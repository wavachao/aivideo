import {
  AiProviderError,
  FakeAiProvider,
  type StoryPlanRequest,
} from "@scenesvg/ai-core";
import {
  createMinimalProject,
  storyPlanProviderFixture,
  storyPlanRequestFixture,
} from "@scenesvg/test-fixtures";
import { describe, expect, it, vi } from "vitest";

import {
  createAiDependencies,
  type AiProjectService,
} from "./ai-dependencies.js";

const scopedRequest = (request: StoryPlanRequest) => ({
  ...request,
  workspaceId: "workspace-a",
});

describe("createAiDependencies", () => {
  it("authorizes the workspace project before invoking the provider", async () => {
    const provider = new FakeAiProvider();
    const get = vi.fn().mockRejectedValue(new Error("not found"));
    const dependencies = createAiDependencies(provider, {
      get,
      saveGenerated: vi.fn(),
    });

    await expect(
      dependencies.storyPlans.generate(scopedRequest(storyPlanRequestFixture)),
    ).rejects.toThrow("not found");
    expect(get).toHaveBeenCalledWith(
      "workspace-a",
      storyPlanRequestFixture.projectId,
    );
    expect(provider.storyPlanCalls).toBe(0);
  });

  it("persists completed scenes independently when a later scene fails", async () => {
    const project = createMinimalProject();
    const provider = new FakeAiProvider({
      scene: [
        {
          templateId: "hook-title",
          slots: { eyebrow: "Hook", title: "Generated" },
        },
        new AiProviderError("UNAVAILABLE"),
      ],
    });
    const saveGenerated = vi.fn(
      (input: Parameters<AiProjectService["saveGenerated"]>[0]) =>
        Promise.resolve({
          project: { ...input.project, revision: 1 },
          revision: 1,
        }),
    );
    const dependencies = createAiDependencies(provider, {
      get: vi.fn().mockResolvedValue({ project, revision: 0 }),
      saveGenerated,
    });

    const response = await dependencies.scenes.generate({
      workspaceId: "workspace-a",
      projectId: project.id,
      baseRevision: 0,
      storyPlan: storyPlanProviderFixture,
    });

    expect(response.scenes.map(({ status }) => status)).toEqual([
      "ready",
      "failed",
    ]);
    expect(response.revision).toBe(1);
    expect(saveGenerated).toHaveBeenCalledOnce();
  });

  it("rejects a stale confirmed revision before provider work", async () => {
    const project = createMinimalProject();
    const provider = new FakeAiProvider();
    const saveGenerated = vi.fn();
    const dependencies = createAiDependencies(provider, {
      get: vi.fn().mockResolvedValue({ project, revision: 2 }),
      saveGenerated,
    });

    await expect(
      dependencies.scenes.generate({
        workspaceId: "workspace-a",
        projectId: project.id,
        baseRevision: 1,
        storyPlan: storyPlanProviderFixture,
      }),
    ).rejects.toMatchObject({ code: "PROJECT_REVISION_CONFLICT" });
    expect(provider.sceneCalls).toBe(0);
    expect(saveGenerated).not.toHaveBeenCalled();
  });
});
