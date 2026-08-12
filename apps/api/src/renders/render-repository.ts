import type { QueryResultRow } from "pg";

import type { DatabaseClient } from "../db/client.js";
import {
  ExportPresetSchema,
  type ExportPreset,
  type RenderJob,
  type RenderJobStatus,
} from "./render-types.js";

interface RenderJobRow extends QueryResultRow {
  readonly id: string;
  readonly workspace_id: string;
  readonly revision_id: string;
  readonly project_id: string;
  readonly composition_id: string;
  readonly preset: unknown;
  readonly engine_version: string;
  readonly idempotency_key: string;
  readonly status: RenderJobStatus;
  readonly cancel_requested: boolean;
  readonly artifact_key: string | null;
  readonly error_code: string | null;
  readonly created_at: Date;
  readonly updated_at: Date;
}

export interface CreateRenderJobInput {
  readonly workspaceId: string;
  readonly revisionId: string;
  readonly projectId: string;
  readonly compositionId: string;
  readonly preset: ExportPreset;
  readonly engineVersion: string;
  readonly idempotencyKey: string;
}

interface TransitionInput {
  readonly workspaceId: string;
  readonly jobId: string;
  readonly status: RenderJobStatus;
  readonly artifactKey?: string;
  readonly errorCode?: string;
}

const renderJob = (row: RenderJobRow): RenderJob => ({
  id: row.id,
  workspaceId: row.workspace_id,
  revisionId: row.revision_id,
  projectId: row.project_id,
  compositionId: row.composition_id,
  preset: ExportPresetSchema.parse(row.preset),
  engineVersion: row.engine_version,
  idempotencyKey: row.idempotency_key,
  status: row.status,
  cancelRequested: row.cancel_requested,
  ...(row.artifact_key === null ? {} : { artifactKey: row.artifact_key }),
  ...(row.error_code === null ? {} : { errorCode: row.error_code }),
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export class PostgresRenderRepository {
  constructor(private readonly client: DatabaseClient) {}

  async create(
    input: CreateRenderJobInput,
  ): Promise<{ readonly job: RenderJob; readonly created: boolean }> {
    const id = `render_${input.idempotencyKey.slice(0, 24)}`;
    const result = await this.client.pool.query<RenderJobRow>(
      "insert into render_jobs (id, workspace_id, project_id, revision_id, composition_id, preset, engine_version, idempotency_key) values ($1, $2, $3, $4, $5, $6::jsonb, $7, $8) on conflict (idempotency_key) do nothing returning *",
      [
        id,
        input.workspaceId,
        input.projectId,
        input.revisionId,
        input.compositionId,
        JSON.stringify(input.preset),
        input.engineVersion,
        input.idempotencyKey,
      ],
    );
    const inserted = result.rows[0];
    if (inserted !== undefined)
      return { job: renderJob(inserted), created: true };
    const existing = await this.client.pool.query<RenderJobRow>(
      "select * from render_jobs where idempotency_key = $1 and workspace_id = $2",
      [input.idempotencyKey, input.workspaceId],
    );
    const row = existing.rows[0];
    if (row === undefined) throw new Error("RENDER_IDEMPOTENCY_COLLISION");
    return { job: renderJob(row), created: false };
  }

  async get(workspaceId: string, jobId: string): Promise<RenderJob | null> {
    const result = await this.client.pool.query<RenderJobRow>(
      "select * from render_jobs where id = $1 and workspace_id = $2",
      [jobId, workspaceId],
    );
    const row = result.rows[0];
    return row === undefined ? null : renderJob(row);
  }

  async transition(input: TransitionInput): Promise<RenderJob | null> {
    const result = await this.client.pool.query<RenderJobRow>(
      "update render_jobs set status = $1, artifact_key = coalesce($2, artifact_key), error_code = coalesce($3, error_code), updated_at = now() where id = $4 and workspace_id = $5 and status not in ('succeeded', 'failed', 'cancelled') returning *",
      [
        input.status,
        input.artifactKey ?? null,
        input.errorCode ?? null,
        input.jobId,
        input.workspaceId,
      ],
    );
    const row = result.rows[0];
    return row === undefined
      ? this.get(input.workspaceId, input.jobId)
      : renderJob(row);
  }

  async requestCancel(
    workspaceId: string,
    jobId: string,
  ): Promise<RenderJob | null> {
    const result = await this.client.pool.query<RenderJobRow>(
      "update render_jobs set status = case when status = 'queued' then 'cancelled' else status end, cancel_requested = case when status in ('queued', 'rendering', 'encoding', 'uploading', 'cancelled') then true else cancel_requested end, updated_at = now() where id = $1 and workspace_id = $2 returning *",
      [jobId, workspaceId],
    );
    const row = result.rows[0];
    return row === undefined ? null : renderJob(row);
  }
}
