import fastify, { type FastifyInstance } from "fastify";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { PatchCoordinator } from "../ai/ai-dependencies.js";
import { registerErrorHandler } from "../http/error-handler.js";
import { registerAiPatchRoutes } from "./ai-patches.js";

const apps: FastifyInstance[] = [];

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

const testApp = async (patches: PatchCoordinator): Promise<FastifyInstance> => {
  const app = fastify({ logger: false });
  registerErrorHandler(app);
  registerAiPatchRoutes(app, patches);
  await app.ready();
  apps.push(app);
  return app;
};

describe("AI patch routes", () => {
  const patchId = "patch_1234567890abcdef12345678";

  it("previews a revision and selection-bound patch", async () => {
    const preview = vi.fn().mockResolvedValue({
      patchId,
      expiresAt: 10_000,
      changes: [{ targetId: "text-1", property: "text", operation: "replace" }],
      warnings: [],
    });
    const app = await testApp({ preview, apply: vi.fn() });
    const response = await app.inject({
      method: "POST",
      url: "/v1/projects/project-minimal/ai-patches:preview",
      headers: { "x-workspace-id": "workspace-a" },
      payload: {
        baseRevision: 0,
        targetIds: ["text-1"],
        instruction: "Shorten the selected title.",
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.body).toContain(patchId);
    expect(preview).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: "workspace-a",
        projectId: "project-minimal",
        baseRevision: 0,
      }),
    );
  });

  it("applies by server patch ID without accepting operations", async () => {
    const apply = vi.fn().mockResolvedValue({
      revision: 1,
      changes: [],
      warnings: [],
    });
    const app = await testApp({ preview: vi.fn(), apply });
    const response = await app.inject({
      method: "POST",
      url: `/v1/projects/project-minimal/ai-patches/${patchId}:apply`,
      headers: { "x-workspace-id": "workspace-a" },
      payload: { operations: [{ op: "remove", path: "/scenes/scene-1" }] },
    });

    expect(response.statusCode).toBe(400);
    expect(apply).not.toHaveBeenCalled();

    const accepted = await app.inject({
      method: "POST",
      url: `/v1/projects/project-minimal/ai-patches/${patchId}:apply`,
      headers: { "x-workspace-id": "workspace-a" },
      payload: {},
    });
    expect(accepted.statusCode, accepted.body).toBe(200);
    expect(apply).toHaveBeenCalledWith({
      workspaceId: "workspace-a",
      projectId: "project-minimal",
      patchId,
    });
  });

  it.each([
    ["AI_OUTPUT_INVALID", 502],
    ["AI_PATCH_OUT_OF_SCOPE", 400],
    ["PATCH_EXPIRED", 400],
    ["PROJECT_REVISION_CONFLICT", 409],
  ])("maps %s without leaking provider data", async (code, status) => {
    const error = Object.assign(new Error("private provider output"), { code });
    const app = await testApp({
      preview: () => Promise.reject(error),
      apply: vi.fn(),
    });
    const response = await app.inject({
      method: "POST",
      url: "/v1/projects/project-minimal/ai-patches:preview",
      headers: { "x-workspace-id": "workspace-a" },
      payload: {
        baseRevision: 0,
        targetIds: ["text-1"],
        instruction: "shorten",
      },
    });

    expect(response.statusCode).toBe(status);
    expect(response.body).not.toContain("private provider output");
  });
});
