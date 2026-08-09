import { FakeAiProvider, type StoryPlanRequest } from "@scenesvg/ai-core";
import { storyPlanRequestFixture } from "@scenesvg/test-fixtures";
import { describe, expect, it, vi } from "vitest";

import { createAiDependencies } from "./ai-dependencies.js";

const scopedRequest = (request: StoryPlanRequest) => ({
  ...request,
  workspaceId: "workspace-a",
});

describe("createAiDependencies", () => {
  it("authorizes the workspace project before invoking the provider", async () => {
    const provider = new FakeAiProvider();
    const authorize = vi.fn().mockRejectedValue(new Error("not found"));
    const dependencies = createAiDependencies(provider, authorize);

    await expect(
      dependencies.storyPlans.generate(scopedRequest(storyPlanRequestFixture)),
    ).rejects.toThrow("not found");
    expect(authorize).toHaveBeenCalledWith(
      "workspace-a",
      storyPlanRequestFixture.projectId,
    );
    expect(provider.storyPlanCalls).toBe(0);
  });
});
