import { storyPlanProviderFixture } from "@scenesvg/test-fixtures";
import fastify, { type FastifyInstance } from "fastify";
import { afterEach, describe, expect, it, vi } from "vitest";

import { registerErrorHandler } from "../http/error-handler.js";
import type { SceneGenerationCoordinator } from "../ai/ai-dependencies.js";
import { registerSceneRoutes } from "./scenes.js";

const apps: FastifyInstance[] = [];

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

const testApp = async (
  generate: SceneGenerationCoordinator["generate"],
): Promise<FastifyInstance> => {
  const app = fastify({ logger: false });
  registerErrorHandler(app);
  registerSceneRoutes(app, { generate });
  await app.ready();
  apps.push(app);
  return app;
};

describe("scene generation route", () => {
  it("returns independent ready and failed scene results", async () => {
    const results = {
      revision: 3,
      scenes: [
        { sceneId: "scene-hook", status: "ready", revision: 2 },
        {
          sceneId: "scene-proof",
          status: "failed",
          reason: "AI_PROVIDER_FAILED",
        },
      ],
    } as const;
    const generate = vi.fn().mockResolvedValue(results);
    const app = await testApp(generate);
    const response = await app.inject({
      method: "POST",
      url: "/v1/projects/project-story-plan/scenes:generate",
      headers: { "x-workspace-id": "workspace-a" },
      payload: {
        baseRevision: 1,
        confirmed: true,
        storyPlan: storyPlanProviderFixture,
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(results);
    expect(generate).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: "workspace-a",
        projectId: "project-story-plan",
        baseRevision: 1,
      }),
    );
  });

  it("requires explicit confirmation before generation", async () => {
    const generate = vi.fn();
    const app = await testApp(generate);
    const response = await app.inject({
      method: "POST",
      url: "/v1/projects/project-story-plan/scenes:generate",
      headers: { "x-workspace-id": "workspace-a" },
      payload: {
        baseRevision: 1,
        confirmed: false,
        storyPlan: storyPlanProviderFixture,
      },
    });

    expect(response.statusCode).toBe(400);
    expect(response.body).toContain("VALIDATION_FAILED");
    expect(generate).not.toHaveBeenCalled();
  });
});
