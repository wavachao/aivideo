import { ProjectSchema, type Project } from "@scenesvg/schema";

import { AppError } from "../http/error-handler.js";
import {
  ProjectPersistenceError,
  type PostgresProjectRepository,
} from "./project-repository.js";

export interface ProjectResponse {
  readonly project: Project;
  readonly revision: number;
}

const notFound = () =>
  new AppError(404, "PROJECT_NOT_FOUND", "The project does not exist.");

const persistenceError = (error: unknown): never => {
  if (
    error instanceof ProjectPersistenceError &&
    error.code === "PROJECT_REVISION_CONFLICT"
  )
    throw new AppError(
      409,
      "PROJECT_REVISION_CONFLICT",
      "The project changed since this edit was prepared.",
    );
  if (error instanceof ProjectPersistenceError) throw notFound();
  throw error;
};

export class ProjectService {
  constructor(private readonly repository: PostgresProjectRepository) {}

  async create(workspaceId: string, input: unknown): Promise<ProjectResponse> {
    const project = ProjectSchema.parse(input);
    const created = await this.repository.create({ workspaceId, project });
    const revision = await this.repository.getRevision(created.id, 0);
    if (revision === null)
      throw new Error("Created project revision is missing.");
    return { project: revision.project, revision: revision.revision };
  }

  async get(workspaceId: string, projectId: string): Promise<ProjectResponse> {
    const record = await this.repository.getCurrent(projectId, workspaceId);
    if (record === null) throw notFound();
    return { project: record.project, revision: record.revision };
  }

  async save(input: {
    readonly workspaceId: string;
    readonly projectId: string;
    readonly baseRevision: number;
    readonly project: unknown;
  }): Promise<ProjectResponse> {
    return this.saveWithSource(input, "user");
  }

  async saveGenerated(input: {
    readonly workspaceId: string;
    readonly projectId: string;
    readonly baseRevision: number;
    readonly project: unknown;
  }): Promise<ProjectResponse> {
    return this.saveWithSource(input, "ai");
  }

  private async saveWithSource(
    input: {
      readonly workspaceId: string;
      readonly projectId: string;
      readonly baseRevision: number;
      readonly project: unknown;
    },
    source: "user" | "ai",
  ): Promise<ProjectResponse> {
    try {
      const project = ProjectSchema.parse(input.project);
      if (project.id !== input.projectId)
        throw new AppError(
          400,
          "VALIDATION_FAILED",
          "The request did not match the required format.",
        );
      const record = await this.repository.saveRevision({
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        baseRevision: input.baseRevision,
        project,
        source,
      });
      return { project: record.project, revision: record.revision };
    } catch (error) {
      return persistenceError(error);
    }
  }
}
