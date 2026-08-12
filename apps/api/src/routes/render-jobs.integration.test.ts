import { createMinimalProject } from "@scenesvg/test-fixtures";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { buildApp } from "../app.js";
import { createDatabaseClient, type DatabaseClient } from "../db/client.js";
import { PostgresProjectRepository } from "../projects/project-repository.js";
import { PostgresRenderRepository } from "../renders/render-repository.js";
import { RenderService } from "../renders/render-service.js";

const databaseUrl =
  process.env["TEST_DATABASE_URL"] ??
  "postgresql://scenesvg@127.0.0.1:55432/scenesvg_test";
const headers = { "x-workspace-id": "workspace-a" };
let client: DatabaseClient;

beforeAll(() => {
  client = createDatabaseClient(databaseUrl);
});
beforeEach(async () => {
  await client.pool.query(
    "truncate render_jobs, project_revisions, projects cascade",
  );
});
afterAll(async () => client.close());

describe("render job routes", () => {
  it("creates one immutable job, reads it, and cancels it durably", async () => {
    const project = createMinimalProject();
    const projects = new PostgresProjectRepository(client);
    await projects.create({ workspaceId: "workspace-a", project });
    const enqueue = vi.fn(() => Promise.resolve());
    const renders = new RenderService(
      new PostgresRenderRepository(client),
      projects,
      {
        availableAssetIds: () => new Set(project.assets.map(({ id }) => id)),
        availableFontFamilies: () =>
          new Set(Object.values(project.brand.fonts)),
      },
      "engine-1",
      { enqueue },
    );
    const app = buildApp({
      health: {
        database: () => Promise.resolve(),
        objectStore: () => Promise.resolve(),
      },
      renders,
    });
    const payload = {
      projectId: project.id,
      revision: 0,
      compositionId: project.compositions[0]?.id,
      preset: {
        format: "mp4",
        resolution: 1080,
        fps: 30,
        transparent: false,
        frame: 0,
      },
    };
    const first = await app.inject({
      method: "POST",
      url: "/v1/render-jobs",
      headers,
      payload,
    });
    const duplicate = await app.inject({
      method: "POST",
      url: "/v1/render-jobs",
      headers,
      payload,
    });
    const firstBody = first.json<{ job: { id: string; revisionId: string } }>();
    const jobId = firstBody.job.id;
    const read = await app.inject({
      method: "GET",
      url: `/v1/render-jobs/${jobId}`,
      headers,
    });
    const crossWorkspace = await app.inject({
      method: "GET",
      url: `/v1/render-jobs/${jobId}`,
      headers: { "x-workspace-id": "workspace-b" },
    });
    const cancelled = await app.inject({
      method: "POST",
      url: `/v1/render-jobs/${jobId}:cancel`,
      headers,
      payload: {},
    });

    expect(first.statusCode, first.body).toBe(202);
    expect(firstBody.job.revisionId).toBe(`${project.id}:revision:0`);
    expect(duplicate.statusCode).toBe(200);
    expect(duplicate.json()).toMatchObject({
      created: false,
      job: { id: jobId },
    });
    expect(read.statusCode).toBe(200);
    expect(crossWorkspace.statusCode).toBe(404);
    expect(cancelled.json()).toMatchObject({ status: "cancelled" });
    expect(enqueue).toHaveBeenCalledTimes(2);
    expect(enqueue).toHaveBeenNthCalledWith(1, jobId);
    expect(enqueue).toHaveBeenNthCalledWith(2, jobId);
    await app.close();
  });

  it("returns every actionable preflight finding without creating a job", async () => {
    const project = createMinimalProject();
    const projects = new PostgresProjectRepository(client);
    await projects.create({ workspaceId: "workspace-a", project });
    const renders = new RenderService(
      new PostgresRenderRepository(client),
      projects,
      {
        availableAssetIds: () => new Set(),
        availableFontFamilies: () => new Set(),
      },
      "engine-1",
      { enqueue: vi.fn(() => Promise.resolve()) },
    );
    const app = buildApp({
      health: {
        database: () => Promise.resolve(),
        objectStore: () => Promise.resolve(),
      },
      renders,
    });
    const response = await app.inject({
      method: "POST",
      url: "/v1/render-jobs",
      headers,
      payload: {
        projectId: project.id,
        revision: 0,
        compositionId: project.compositions[0]?.id,
        preset: {
          format: "mp4",
          resolution: 1080,
          fps: 30,
          transparent: false,
          frame: 0,
        },
      },
    });

    expect(response.statusCode).toBe(400);
    const body = response.json<{
      error: { code: string; details: { findings: unknown[] } };
    }>();
    expect(body.error.code).toBe("RENDER_PREFLIGHT_FAILED");
    expect(body.error.details.findings).toContainEqual(
      expect.objectContaining({ code: "MISSING_FONT" }),
    );
    const count = await client.pool.query<{ count: string }>(
      "select count(*)::text as count from render_jobs",
    );
    expect(count.rows[0]?.count).toBe("0");
    await app.close();
  });
});
