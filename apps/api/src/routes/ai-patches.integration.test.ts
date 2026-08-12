import { FakeAiProvider } from "@scenesvg/ai-core";
import { createMinimalProject } from "@scenesvg/test-fixtures";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { createAiDependencies } from "../ai/ai-dependencies.js";
import { buildApp } from "../app.js";
import { createDatabaseClient, type DatabaseClient } from "../db/client.js";
import { PostgresProjectRepository } from "../projects/project-repository.js";
import { ProjectService } from "../projects/project-service.js";

const databaseUrl =
  process.env["TEST_DATABASE_URL"] ??
  "postgresql://scenesvg@127.0.0.1:55432/scenesvg_test";
const PreviewSchema = z.object({ patchId: z.string() });

let client: DatabaseClient;

beforeAll(() => {
  client = createDatabaseClient(databaseUrl);
});
beforeEach(async () => {
  await client.pool.query("truncate project_revisions, projects cascade");
});
afterAll(async () => client.close());

describe("AI patch persistence", () => {
  it("applies the server preview as one immutable AI revision", async () => {
    const repository = new PostgresProjectRepository(client);
    const projects = new ProjectService(repository);
    const project = createMinimalProject();
    const provider = new FakeAiProvider({
      patch: [
        {
          id: "provider-patch",
          baseRevision: 0,
          targetIds: ["text-1"],
          operations: [
            {
              op: "replace",
              path: "/scenes/scene-2/nodes/text-1/props/text",
              value: "Applied from the server copy",
            },
          ],
          reason: "shorten",
          expectedVisualChange: "short title",
          warnings: [],
        },
      ],
    });
    const app = buildApp({
      health: {
        database: () => Promise.resolve(),
        objectStore: () => Promise.resolve(),
      },
      projects,
      ai: createAiDependencies(provider, projects),
    });
    await app.inject({
      method: "POST",
      url: "/v1/projects",
      headers: { "x-workspace-id": "workspace-a" },
      payload: { project },
    });
    const previewResponse = await app.inject({
      method: "POST",
      url: `/v1/projects/${project.id}/ai-patches:preview`,
      headers: { "x-workspace-id": "workspace-a" },
      payload: {
        baseRevision: 0,
        targetIds: ["text-1"],
        instruction: "shorten",
      },
    });
    const { patchId } = PreviewSchema.parse(previewResponse.json());

    const crossWorkspace = await app.inject({
      method: "POST",
      url: `/v1/projects/${project.id}/ai-patches/${patchId}:apply`,
      headers: { "x-workspace-id": "workspace-b" },
      payload: {},
    });
    const applied = await app.inject({
      method: "POST",
      url: `/v1/projects/${project.id}/ai-patches/${patchId}:apply`,
      headers: { "x-workspace-id": "workspace-a" },
      payload: {},
    });
    const revision = await repository.getRevision(project.id, 1);
    const node = revision?.project.scenes[1]?.nodes[0];

    expect(previewResponse.statusCode).toBe(200);
    expect(crossWorkspace.statusCode).toBe(404);
    expect(applied.statusCode).toBe(200);
    expect(applied.json()).toMatchObject({ revision: 1 });
    expect(revision?.source).toBe("ai");
    expect(node?.type === "text" ? node.props.text : undefined).toBe(
      "Applied from the server copy",
    );
    await app.close();
  });

  it.each([
    {
      name: "stale revision",
      requestRevision: 99,
      requestTargets: ["text-1"],
      providerTargets: ["text-1"],
      path: "/scenes/scene-2/nodes/text-1/props/text",
      status: 409,
      code: "PROJECT_REVISION_CONFLICT",
    },
    {
      name: "target escape",
      requestRevision: 0,
      requestTargets: ["text-1"],
      providerTargets: ["rect-1"],
      path: "/scenes/scene-1/nodes/rect-1/props/x",
      status: 502,
      code: "AI_OUTPUT_INVALID",
    },
    {
      name: "root tamper",
      requestRevision: 0,
      requestTargets: ["text-1"],
      providerTargets: ["text-1"],
      path: "/brand/colors/background",
      status: 502,
      code: "AI_OUTPUT_INVALID",
    },
  ])("rejects $name through the HTTP preview boundary", async (attack) => {
    const repository = new PostgresProjectRepository(client);
    const projects = new ProjectService(repository);
    const project = createMinimalProject();
    const provider = new FakeAiProvider({
      patch: [
        {
          id: "provider-attack",
          baseRevision: attack.requestRevision,
          targetIds: attack.providerTargets,
          operations: [{ op: "replace", path: attack.path, value: "tampered" }],
          reason: "Synthetic attack",
          expectedVisualChange: "None",
          warnings: [],
        },
      ],
    });
    const app = buildApp({
      health: {
        database: () => Promise.resolve(),
        objectStore: () => Promise.resolve(),
      },
      projects,
      ai: createAiDependencies(provider, projects),
    });
    await app.inject({
      method: "POST",
      url: "/v1/projects",
      headers: { "x-workspace-id": "workspace-a" },
      payload: { project },
    });
    const response = await app.inject({
      method: "POST",
      url: `/v1/projects/${project.id}/ai-patches:preview`,
      headers: { "x-workspace-id": "workspace-a" },
      payload: {
        baseRevision: attack.requestRevision,
        targetIds: attack.requestTargets,
        instruction: "Attempt to escape selection",
      },
    });

    expect(response.statusCode).toBe(attack.status);
    expect(response.json()).toMatchObject({ error: { code: attack.code } });
    expect((await projects.get("workspace-a", project.id)).revision).toBe(0);
    await app.close();
  });
});
