import { createMinimalProject } from "@scenesvg/test-fixtures";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { createDatabaseClient, type DatabaseClient } from "../db/client.js";
import { PostgresProjectRepository } from "../projects/project-repository.js";
import { renderIdempotencyKey } from "./render-preflight.js";
import { PostgresRenderRepository } from "./render-repository.js";
import type { ExportPreset } from "./render-types.js";

const databaseUrl =
  process.env["TEST_DATABASE_URL"] ??
  "postgresql://scenesvg@127.0.0.1:55432/scenesvg_test";
const preset: ExportPreset = {
  format: "mp4",
  resolution: 1080,
  fps: 30,
  transparent: false,
  frame: 0,
};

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

const createInput = (suffix: string) => {
  const project = createMinimalProject();
  const revisionId = `${project.id}:revision:0`;
  const compositionId = project.compositions[0]?.id ?? "missing";
  const input = {
    workspaceId: "workspace-a",
    revisionId,
    projectId: project.id,
    compositionId,
    preset: {
      ...preset,
      format: suffix === "base" ? "mp4" : "webm",
    } as ExportPreset,
    engineVersion: "engine-1",
  };
  return {
    project,
    input: { ...input, idempotencyKey: renderIdempotencyKey(input) },
  };
};

const createProject = async () => {
  const { project } = createInput("base");
  await new PostgresProjectRepository(client).create({
    workspaceId: "workspace-a",
    project,
  });
};

describe("PostgresRenderRepository", () => {
  it("returns the existing immutable-revision job for a duplicate key", async () => {
    await createProject();
    const repository = new PostgresRenderRepository(client);
    const { input } = createInput("base");
    const first = await repository.create(input);
    const duplicate = await repository.create(input);

    expect(first.created).toBe(true);
    expect(duplicate.created).toBe(false);
    expect(duplicate.job.id).toBe(first.job.id);
    expect(duplicate.job.revisionId).toBe(input.revisionId);
  });

  it.each([
    ["queued", "cancelled", true],
    ["rendering", "rendering", true],
    ["encoding", "encoding", true],
    ["uploading", "uploading", true],
    ["succeeded", "succeeded", false],
    ["failed", "failed", false],
    ["cancelled", "cancelled", true],
  ] as const)(
    "handles cancellation from %s without corrupting terminal state",
    async (from, expected, requested) => {
      await createProject();
      const repository = new PostgresRenderRepository(client);
      const { input } = createInput("base");
      const created = await repository.create(input);
      if (from !== "queued")
        await repository.transition({
          workspaceId: input.workspaceId,
          jobId: created.job.id,
          status: from,
        });

      const cancelled = await repository.requestCancel(
        input.workspaceId,
        created.job.id,
      );
      expect(cancelled?.status).toBe(expected);
      expect(cancelled?.cancelRequested).toBe(requested);
    },
  );

  it("isolates job reads by workspace", async () => {
    await createProject();
    const repository = new PostgresRenderRepository(client);
    const { input } = createInput("base");
    const created = await repository.create(input);

    await expect(
      repository.get("workspace-a", created.job.id),
    ).resolves.toEqual(created.job);
    await expect(
      repository.get("workspace-b", created.job.id),
    ).resolves.toBeNull();
  });
});
