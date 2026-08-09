import { createMinimalProject } from "@scenesvg/test-fixtures";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { buildApp } from "../app.js";
import { createDatabaseClient, type DatabaseClient } from "../db/client.js";
import { PostgresProjectRepository } from "../projects/project-repository.js";
import { ProjectService } from "../projects/project-service.js";

const databaseUrl =
  process.env["TEST_DATABASE_URL"] ??
  "postgresql://scenesvg@127.0.0.1:55432/scenesvg_test";
const ResponseSchema = z.object({ project: z.unknown(), revision: z.number() });

let client: DatabaseClient;

beforeAll(() => {
  client = createDatabaseClient(databaseUrl);
});

beforeEach(async () => {
  await client.pool.query("truncate project_revisions, projects cascade");
});

afterAll(async () => client.close());

const testApp = async () => {
  const repository = new PostgresProjectRepository(client);
  const app = buildApp({
    health: {
      database: async () => client.pool.query("select 1").then(() => undefined),
      objectStore: () => Promise.resolve(),
    },
    projects: new ProjectService(repository),
  });
  await app.ready();
  return app;
};

describe("project routes", () => {
  it("creates and reads a workspace-scoped project", async () => {
    const app = await testApp();
    const project = createMinimalProject();
    const created = await app.inject({
      method: "POST",
      url: "/v1/projects",
      headers: { "x-workspace-id": "workspace-a" },
      payload: { project },
    });
    const read = await app.inject({
      method: "GET",
      url: `/v1/projects/${project.id}`,
      headers: { "x-workspace-id": "workspace-a" },
    });
    const isolated = await app.inject({
      method: "GET",
      url: `/v1/projects/${project.id}`,
      headers: { "x-workspace-id": "workspace-b" },
    });

    expect(created.statusCode).toBe(201);
    expect(
      ResponseSchema.parse(JSON.parse(read.body) as unknown).revision,
    ).toBe(0);
    expect(isolated.statusCode).toBe(404);
    await app.close();
  });

  it("returns one conflict for concurrent patches", async () => {
    const app = await testApp();
    const project = createMinimalProject();
    await app.inject({
      method: "POST",
      url: "/v1/projects",
      headers: { "x-workspace-id": "workspace-a" },
      payload: { project },
    });
    const patch = (title: string) =>
      app.inject({
        method: "PATCH",
        url: `/v1/projects/${project.id}`,
        headers: { "x-workspace-id": "workspace-a" },
        payload: { baseRevision: 0, project: { ...project, title } },
      });
    const responses = await Promise.all([patch("Writer A"), patch("Writer B")]);

    expect(responses.map(({ statusCode }) => statusCode).sort()).toEqual([
      200, 409,
    ]);
    expect(
      responses.find(({ statusCode }) => statusCode === 409)?.body,
    ).toContain("PROJECT_REVISION_CONFLICT");
    await app.close();
  });

  it("rejects invalid projects and URL/body ID mismatches", async () => {
    const app = await testApp();
    const project = createMinimalProject();
    const invalid = await app.inject({
      method: "POST",
      url: "/v1/projects",
      headers: { "x-workspace-id": "workspace-a" },
      payload: { project: {} },
    });
    await app.inject({
      method: "POST",
      url: "/v1/projects",
      headers: { "x-workspace-id": "workspace-a" },
      payload: { project },
    });
    const mismatch = await app.inject({
      method: "PATCH",
      url: `/v1/projects/${project.id}`,
      headers: { "x-workspace-id": "workspace-a" },
      payload: {
        baseRevision: 0,
        project: { ...project, id: "different-project" },
      },
    });

    expect(invalid.statusCode).toBe(400);
    expect(mismatch.statusCode).toBe(400);
    await app.close();
  });
});
