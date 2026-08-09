import {
  storyPlanProviderFixture,
  storyPlanRequestFixture,
} from "@scenesvg/test-fixtures";
import fastify, { type FastifyInstance } from "fastify";
import { afterEach, describe, expect, it, vi } from "vitest";

import { registerErrorHandler } from "../http/error-handler.js";
import type { StoryPlanGenerator } from "../ai/ai-dependencies.js";
import { registerStoryPlanRoutes } from "./story-plan.js";

const apps: FastifyInstance[] = [];

const requestPayload = {
  sourceText: storyPlanRequestFixture.sourceText,
  audience: storyPlanRequestFixture.audience,
  goal: storyPlanRequestFixture.goal,
  language: storyPlanRequestFixture.language,
  fps: storyPlanRequestFixture.fps,
  targetDurationFrames: storyPlanRequestFixture.targetDurationFrames,
};

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

const testApp = async (
  generate: StoryPlanGenerator["generate"],
): Promise<FastifyInstance> => {
  const app = fastify({ logger: false });
  registerErrorHandler(app);
  registerStoryPlanRoutes(app, { generate });
  await app.ready();
  apps.push(app);
  return app;
};

describe("story plan route", () => {
  it("returns a validated plan with project and workspace scope", async () => {
    const generate = vi.fn().mockResolvedValue(storyPlanProviderFixture);
    const app = await testApp(generate);
    const response = await app.inject({
      method: "POST",
      url: "/v1/projects/project-story-plan/story-plan:generate",
      headers: { "x-workspace-id": "workspace-a" },
      payload: requestPayload,
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(storyPlanProviderFixture);
    expect(generate).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: "project-story-plan",
        workspaceId: "workspace-a",
      }),
    );
  });

  it("maps invalid provider output to a redacted stable error", async () => {
    const invalid = Object.assign(new Error("secret provider output"), {
      code: "AI_OUTPUT_INVALID",
    });
    const app = await testApp(() => Promise.reject(invalid));
    const response = await app.inject({
      method: "POST",
      url: "/v1/projects/project-story-plan/story-plan:generate",
      headers: { "x-workspace-id": "workspace-a" },
      payload: requestPayload,
    });

    expect(response.statusCode).toBe(502);
    expect(response.body).toContain("AI_OUTPUT_INVALID");
    expect(response.body).not.toContain("secret provider output");
  });

  it("rejects missing authorization and invalid input before generation", async () => {
    const generate = vi.fn();
    const app = await testApp(generate);
    const response = await app.inject({
      method: "POST",
      url: "/v1/projects/project-story-plan/story-plan:generate",
      payload: { sourceText: "too short" },
    });

    expect(response.statusCode).toBe(400);
    expect(response.body).toContain("VALIDATION_FAILED");
    expect(generate).not.toHaveBeenCalled();
  });
});
