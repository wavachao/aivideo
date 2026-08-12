import { createHash } from "node:crypto";

import { ProjectSchema, type Project } from "@scenesvg/schema";
import type { PoolClient, QueryResultRow } from "pg";

import type { DatabaseClient } from "../db/client.js";

export type ProjectPersistenceErrorCode =
  "PROJECT_NOT_FOUND" | "PROJECT_REVISION_CONFLICT";

export class ProjectPersistenceError extends Error {
  constructor(readonly code: ProjectPersistenceErrorCode) {
    super(code);
    this.name = "ProjectPersistenceError";
  }
}

export interface ProjectRecord {
  readonly id: string;
  readonly workspaceId: string;
  readonly currentRevision: number;
  readonly title: string;
  readonly createdAt: Date;
}

export interface ProjectRevisionRecord {
  readonly id: string;
  readonly projectId: string;
  readonly revision: number;
  readonly contentHash: string;
  readonly project: Project;
  readonly source: string;
  readonly createdAt: Date;
}

export interface CreateProjectRecord {
  readonly workspaceId: string;
  readonly project: Project;
}

export interface SaveRevisionInput extends CreateProjectRecord {
  readonly projectId: string;
  readonly baseRevision: number;
  readonly source: "user" | "ai" | "import";
}

export interface ProjectRepository {
  create(input: CreateProjectRecord): Promise<ProjectRecord>;
  getRevision(
    projectId: string,
    revision: number,
  ): Promise<ProjectRevisionRecord | null>;
  getRevisionForWorkspace(
    projectId: string,
    revision: number,
    workspaceId: string,
  ): Promise<ProjectRevisionRecord | null>;
  saveRevision(input: SaveRevisionInput): Promise<ProjectRevisionRecord>;
}

interface ProjectRow extends QueryResultRow {
  readonly id: string;
  readonly workspace_id: string;
  readonly current_revision: number;
  readonly title: string;
  readonly created_at: Date;
  readonly deleted_at: Date | null;
}

interface RevisionRow extends QueryResultRow {
  readonly id: string;
  readonly project_id: string;
  readonly revision: number;
  readonly content_hash: string;
  readonly snapshot: unknown;
  readonly source: string;
  readonly created_at: Date;
}

const canonicalJson = (value: unknown): string => {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  return `{${Object.entries(value)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, entry]) => `${JSON.stringify(key)}:${canonicalJson(entry)}`)
    .join(",")}}`;
};

export const projectContentHash = (project: Project): string =>
  createHash("sha256").update(canonicalJson(project)).digest("hex");

const revisionRecord = (row: RevisionRow): ProjectRevisionRecord => ({
  id: row.id,
  projectId: row.project_id,
  revision: row.revision,
  contentHash: row.content_hash,
  project: ProjectSchema.parse(row.snapshot),
  source: row.source,
  createdAt: row.created_at,
});

const projectRecord = (row: ProjectRow): ProjectRecord => ({
  id: row.id,
  workspaceId: row.workspace_id,
  currentRevision: row.current_revision,
  title: row.title,
  createdAt: row.created_at,
});

const rollback = async (client: PoolClient, error: unknown): Promise<never> => {
  await client.query("rollback");
  throw error;
};

export class PostgresProjectRepository implements ProjectRepository {
  constructor(private readonly client: DatabaseClient) {}

  async create(input: CreateProjectRecord): Promise<ProjectRecord> {
    const project = ProjectSchema.parse({ ...input.project, revision: 0 });
    const connection = await this.client.pool.connect();
    try {
      await connection.query("begin");
      const result = await connection.query<ProjectRow>(
        "insert into projects (id, workspace_id, title, current_revision) values ($1, $2, $3, 0) returning *",
        [project.id, input.workspaceId, project.title],
      );
      await this.insertRevision(connection, project, input.workspaceId, "user");
      await connection.query("commit");
      const row = result.rows[0];
      if (row === undefined) throw new Error("Project insert returned no row.");
      return projectRecord(row);
    } catch (error) {
      return await rollback(connection, error);
    } finally {
      connection.release();
    }
  }

  async getRevision(
    projectId: string,
    revision: number,
  ): Promise<ProjectRevisionRecord | null> {
    const result = await this.client.pool.query<RevisionRow>(
      "select * from project_revisions where project_id = $1 and revision = $2",
      [projectId, revision],
    );
    const row = result.rows[0];
    return row === undefined ? null : revisionRecord(row);
  }

  async getRevisionForWorkspace(
    projectId: string,
    revision: number,
    workspaceId: string,
  ): Promise<ProjectRevisionRecord | null> {
    const result = await this.client.pool.query<RevisionRow>(
      "select * from project_revisions where project_id = $1 and revision = $2 and workspace_id = $3",
      [projectId, revision, workspaceId],
    );
    const row = result.rows[0];
    return row === undefined ? null : revisionRecord(row);
  }

  async getCurrent(
    projectId: string,
    workspaceId: string,
  ): Promise<ProjectRevisionRecord | null> {
    const result = await this.client.pool.query<RevisionRow>(
      "select r.* from projects p join project_revisions r on r.project_id = p.id and r.revision = p.current_revision where p.id = $1 and p.workspace_id = $2 and p.deleted_at is null",
      [projectId, workspaceId],
    );
    const row = result.rows[0];
    return row === undefined ? null : revisionRecord(row);
  }

  async saveRevision(input: SaveRevisionInput): Promise<ProjectRevisionRecord> {
    const connection = await this.client.pool.connect();
    try {
      await connection.query("begin");
      const projectRow = await this.lockProject(connection, input);
      const revision = projectRow.current_revision + 1;
      const project = ProjectSchema.parse({ ...input.project, revision });
      const record = await this.insertRevision(
        connection,
        project,
        input.workspaceId,
        input.source,
      );
      await connection.query(
        "update projects set current_revision = $1, title = $2, updated_at = now() where id = $3",
        [revision, project.title, input.projectId],
      );
      await connection.query("commit");
      return record;
    } catch (error) {
      return await rollback(connection, error);
    } finally {
      connection.release();
    }
  }

  private async lockProject(
    connection: PoolClient,
    input: SaveRevisionInput,
  ): Promise<ProjectRow> {
    const result = await connection.query<ProjectRow>(
      "select * from projects where id = $1 and workspace_id = $2 and deleted_at is null for update",
      [input.projectId, input.workspaceId],
    );
    const row = result.rows[0];
    if (row === undefined)
      throw new ProjectPersistenceError("PROJECT_NOT_FOUND");
    if (row.current_revision !== input.baseRevision)
      throw new ProjectPersistenceError("PROJECT_REVISION_CONFLICT");
    return row;
  }

  private async insertRevision(
    connection: PoolClient,
    project: Project,
    workspaceId: string,
    source: SaveRevisionInput["source"],
  ): Promise<ProjectRevisionRecord> {
    const result = await connection.query<RevisionRow>(
      "insert into project_revisions (id, project_id, workspace_id, revision, content_hash, snapshot, source) values ($1, $2, $3, $4, $5, $6::jsonb, $7) returning *",
      [
        `${project.id}:revision:${String(project.revision)}`,
        project.id,
        workspaceId,
        project.revision,
        projectContentHash(project),
        JSON.stringify(project),
        source,
      ],
    );
    const row = result.rows[0];
    if (row === undefined) throw new Error("Revision insert returned no row.");
    return revisionRecord(row);
  }
}
