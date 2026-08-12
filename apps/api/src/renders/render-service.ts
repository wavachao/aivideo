import type { Project } from "@scenesvg/schema";

import { AppError } from "../http/error-handler.js";
import type { PostgresProjectRepository } from "../projects/project-repository.js";
import {
  renderIdempotencyKey,
  runRenderPreflight,
} from "./render-preflight.js";
import type { RenderQueue } from "./render-queue.js";
import { type PostgresRenderRepository } from "./render-repository.js";
import { ExportPresetSchema, type RenderJob } from "./render-types.js";

export interface RenderResourceInventory {
  availableAssetIds(
    project: Project,
  ): ReadonlySet<string> | Promise<ReadonlySet<string>>;
  availableFontFamilies(
    project: Project,
  ): ReadonlySet<string> | Promise<ReadonlySet<string>>;
}

export interface CreateRenderRequest {
  readonly workspaceId: string;
  readonly projectId: string;
  readonly revision: number;
  readonly compositionId: string;
  readonly preset: unknown;
}

const notFound = () =>
  new AppError(404, "RENDER_JOB_NOT_FOUND", "The render job does not exist.");

export class RenderService {
  constructor(
    private readonly renders: PostgresRenderRepository,
    private readonly projects: PostgresProjectRepository,
    private readonly inventory: RenderResourceInventory,
    private readonly engineVersion: string,
    private readonly queue: RenderQueue,
  ) {}

  async create(input: CreateRenderRequest): Promise<{
    readonly job: RenderJob;
    readonly created: boolean;
  }> {
    const revision = await this.projects.getRevisionForWorkspace(
      input.projectId,
      input.revision,
      input.workspaceId,
    );
    if (revision === null) throw notFound();
    const revisionId = revision.id;
    const preflight = runRenderPreflight({
      project: revision.project,
      revisionId,
      compositionId: input.compositionId,
      preset: input.preset,
      engineVersion: this.engineVersion,
      availableAssetIds: await this.inventory.availableAssetIds(
        revision.project,
      ),
      availableFontFamilies: await this.inventory.availableFontFamilies(
        revision.project,
      ),
      cancelledRevisionIds: new Set(),
    });
    if (!preflight.ok)
      throw new AppError(
        400,
        "RENDER_PREFLIGHT_FAILED",
        "Resolve every export preflight finding before retrying.",
        { findings: preflight.findings },
      );
    const preset = ExportPresetSchema.parse(input.preset);
    const idempotencyKey = renderIdempotencyKey({
      revisionId,
      compositionId: input.compositionId,
      preset,
      engineVersion: this.engineVersion,
    });
    const result = await this.renders.create({
      workspaceId: input.workspaceId,
      projectId: input.projectId,
      revisionId,
      compositionId: input.compositionId,
      preset,
      engineVersion: this.engineVersion,
      idempotencyKey,
    });
    await this.queue.enqueue(result.job.id);
    return result;
  }

  async get(workspaceId: string, jobId: string): Promise<RenderJob> {
    const job = await this.renders.get(workspaceId, jobId);
    if (job === null) throw notFound();
    return job;
  }

  async cancel(workspaceId: string, jobId: string): Promise<RenderJob> {
    const job = await this.renders.requestCancel(workspaceId, jobId);
    if (job === null) throw notFound();
    return job;
  }
}
