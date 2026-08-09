import { FakeAiProvider } from "@scenesvg/ai-core";
import {
  createMinimalProject,
  storyPlanProviderFixture,
} from "@scenesvg/test-fixtures";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { createAiDependencies } from "../ai/ai-dependencies.js";
import { buildApp } from "../app.js";
import { createDatabaseClient, type DatabaseClient } from "../db/client.js";
import { PostgresProjectRepository } from "../projects/project-repository.js";
import { ProjectService } from "../projects/project-service.js";

const databaseUrl =
  process.env["TEST_DATABASE_URL"] ??
  "postgresql://scenesvg@127.0.0.1:55432/scenesvg_test";

let client: DatabaseClient;

beforeAll(() => {
  client = createDatabaseClient(databaseUrl);
});

beforeEach(async () => {
  await client.pool.query("truncate project_revisions, projects cascade");
});

afterAll(async () => client.close());

describe("scene generation persistence", () => {
  it("commits each valid scene as its own AI revision", async () => {
    const repository = new PostgresProjectRepository(client);
    const projects = new ProjectService(repository);
    const provider = new FakeAiProvider({
      scene: storyPlanProviderFixture.scenes.map((scene) => ({
        templateId: "hook-title",
        slots: { eyebrow: scene.purpose, title: scene.screenText },
      })),
    });
    const app = buildApp({
      health: {
        database: () => Promise.resolve(),
        objectStore: () => Promise.resolve(),
      },
      projects,
      ai: createAiDependencies(provider, projects),
    });
    const project = createMinimalProject();
    await app.inject({
      method: "POST",
      url: "/v1/projects",
      headers: { "x-workspace-id": "workspace-a" },
      payload: { project },
    });

    const response = await app.inject({
      method: "POST",
      url: `/v1/projects/${project.id}/scenes:generate`,
      headers: { "x-workspace-id": "workspace-a" },
      payload: {
        baseRevision: 0,
        confirmed: true,
        storyPlan: storyPlanProviderFixture,
      },
    });
    const sources = await client.pool.query<{ readonly source: string }>(
      "select source from project_revisions where project_id = $1 order by revision",
      [project.id],
    );

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ revision: 2 });
    expect(sources.rows.map(({ source }) => source)).toEqual([
      "user",
      "ai",
      "ai",
    ]);
    expect(
      (await repository.getRevision(project.id, 1))?.project.scenes,
    ).toHaveLength(3);
    expect(
      (await repository.getRevision(project.id, 2))?.project.scenes,
    ).toHaveLength(4);

    const stale = await app.inject({
      method: "POST",
      url: `/v1/projects/${project.id}/scenes:generate`,
      headers: { "x-workspace-id": "workspace-a" },
      payload: {
        baseRevision: 0,
        confirmed: true,
        storyPlan: storyPlanProviderFixture,
      },
    });
    expect(stale.statusCode).toBe(409);
    await app.close();
  });
});
