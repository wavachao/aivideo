import { createMinimalProject } from "@scenesvg/test-fixtures";
import { ProjectSchema } from "@scenesvg/schema";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { createDatabaseClient, type DatabaseClient } from "../db/client.js";
import {
  PostgresProjectRepository,
  ProjectPersistenceError,
  projectContentHash,
} from "./project-repository.js";

const databaseUrl =
  process.env["TEST_DATABASE_URL"] ??
  "postgresql://scenesvg@127.0.0.1:55432/scenesvg_test";

let client: DatabaseClient;
let repository: PostgresProjectRepository;

beforeAll(() => {
  client = createDatabaseClient(databaseUrl);
  repository = new PostgresProjectRepository(client);
});

beforeEach(async () => {
  await client.pool.query("truncate project_revisions, projects cascade");
});

afterAll(async () => client.close());

describe("PostgresProjectRepository", () => {
  it("hashes canonical project content independent of key order", () => {
    const project = createMinimalProject();
    const reordered = ProjectSchema.parse(
      Object.fromEntries(Object.entries(project).reverse()),
    );
    expect(projectContentHash(reordered)).toBe(projectContentHash(project));
    expect(projectContentHash({ ...project, title: "Changed" })).not.toBe(
      projectContentHash(project),
    );
  });

  it("stores immutable, hashed, monotonic revisions", async () => {
    const project = createMinimalProject();
    const created = await repository.create({
      workspaceId: "workspace-a",
      project,
    });
    const saved = await repository.saveRevision({
      workspaceId: "workspace-a",
      projectId: project.id,
      baseRevision: 0,
      project: { ...project, title: "Revision one" },
      source: "user",
    });

    expect(created.currentRevision).toBe(0);
    expect(saved.revision).toBe(1);
    expect(saved.contentHash).toMatch(/^[a-f0-9]{64}$/u);
    expect((await repository.getRevision(project.id, 0))?.project.title).toBe(
      project.title,
    );
    expect((await repository.getRevision(project.id, 1))?.project.title).toBe(
      "Revision one",
    );
    await expect(
      client.pool.query(
        "update project_revisions set content_hash = repeat('0', 64) where project_id = $1",
        [project.id],
      ),
    ).rejects.toThrow(/immutable/u);
  });

  it("allows exactly one concurrent write from the same base revision", async () => {
    const project = createMinimalProject();
    await repository.create({ workspaceId: "workspace-a", project });
    const writes = await Promise.allSettled([
      repository.saveRevision({
        workspaceId: "workspace-a",
        projectId: project.id,
        baseRevision: 0,
        project: { ...project, title: "Writer A" },
        source: "user",
      }),
      repository.saveRevision({
        workspaceId: "workspace-a",
        projectId: project.id,
        baseRevision: 0,
        project: { ...project, title: "Writer B" },
        source: "user",
      }),
    ]);

    expect(writes.filter(({ status }) => status === "fulfilled")).toHaveLength(
      1,
    );
    const rejected = writes.find(({ status }) => status === "rejected");
    expect(rejected?.status).toBe("rejected");
    if (rejected?.status === "rejected") {
      expect(rejected.reason).toBeInstanceOf(ProjectPersistenceError);
      expect((rejected.reason as ProjectPersistenceError).code).toBe(
        "PROJECT_REVISION_CONFLICT",
      );
    }
  });

  it("excludes other workspaces and soft-deleted projects", async () => {
    const project = createMinimalProject();
    await repository.create({ workspaceId: "workspace-a", project });

    expect(await repository.getCurrent(project.id, "workspace-b")).toBeNull();
    await expect(
      repository.saveRevision({
        workspaceId: "workspace-b",
        projectId: project.id,
        baseRevision: 0,
        project,
        source: "user",
      }),
    ).rejects.toMatchObject({ code: "PROJECT_NOT_FOUND" });

    await client.pool.query(
      "update projects set deleted_at = now() where id = $1",
      [project.id],
    );
    expect(await repository.getCurrent(project.id, "workspace-a")).toBeNull();
    await expect(
      repository.saveRevision({
        workspaceId: "workspace-a",
        projectId: project.id,
        baseRevision: 0,
        project,
        source: "user",
      }),
    ).rejects.toMatchObject({ code: "PROJECT_NOT_FOUND" });
  });
});
