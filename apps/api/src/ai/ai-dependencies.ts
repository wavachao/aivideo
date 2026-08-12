import {
  InMemoryPatchPreviewStore,
  PatchService,
  SceneGenerationService,
  StoryPlanService,
  type AiProvider,
  type StoryPlanRequest,
} from "@scenesvg/ai-core";
import {
  StoryPlanSchema,
  type Project,
  type StoryPlan,
} from "@scenesvg/schema";

import { AppError } from "../http/error-handler.js";
import type { ProjectResponse } from "../projects/project-service.js";

export interface ScopedStoryPlanRequest extends StoryPlanRequest {
  readonly workspaceId: string;
}

export interface StoryPlanGenerator {
  generate(input: ScopedStoryPlanRequest): Promise<StoryPlan>;
}

export interface AiDependencies {
  readonly storyPlans: StoryPlanGenerator;
  readonly scenes: SceneGenerationCoordinator;
  readonly patches: PatchCoordinator;
}

export interface SceneGenerationRequest {
  readonly workspaceId: string;
  readonly projectId: string;
  readonly baseRevision: number;
  readonly storyPlan: StoryPlan;
}

export interface SceneGenerationResponse {
  readonly revision: number;
  readonly scenes: readonly SceneGenerationItem[];
}

export type SceneGenerationItem =
  | {
      readonly sceneId: string;
      readonly status: "ready";
      readonly revision: number;
      readonly warning?: "SAFE_TEMPLATE_FALLBACK";
    }
  | {
      readonly sceneId: string;
      readonly status: "failed";
      readonly reason: string;
    };

export interface SceneGenerationCoordinator {
  generate(input: SceneGenerationRequest): Promise<SceneGenerationResponse>;
}

export interface AiProjectService {
  get(workspaceId: string, projectId: string): Promise<ProjectResponse>;
  saveGenerated(input: {
    readonly workspaceId: string;
    readonly projectId: string;
    readonly baseRevision: number;
    readonly project: Project;
  }): Promise<ProjectResponse>;
}

export interface PatchPreviewRequest {
  readonly workspaceId: string;
  readonly projectId: string;
  readonly baseRevision: number;
  readonly targetIds: readonly string[];
  readonly instruction: string;
}

export interface PatchApplyRequest {
  readonly workspaceId: string;
  readonly projectId: string;
  readonly patchId: string;
}

export interface PatchCoordinator {
  preview(input: PatchPreviewRequest): Promise<{
    readonly patchId: string;
    readonly expiresAt: number;
    readonly changes: readonly {
      readonly targetId: string;
      readonly property: string;
      readonly operation: "add" | "remove" | "replace";
    }[];
    readonly warnings: readonly string[];
  }>;
  apply(input: PatchApplyRequest): Promise<{
    readonly revision: number;
    readonly changes: readonly {
      readonly targetId: string;
      readonly property: string;
      readonly operation: "add" | "remove" | "replace";
    }[];
    readonly warnings: readonly string[];
  }>;
}

const patchCoordinator = (
  provider: AiProvider,
  projects: AiProjectService,
): PatchCoordinator => {
  const service = new PatchService(provider, new InMemoryPatchPreviewStore());
  return {
    preview: async (input) => {
      const current = await projects.get(input.workspaceId, input.projectId);
      return service.preview({
        workspaceId: input.workspaceId,
        project: current.project,
        instruction: input.instruction,
        baseRevision: input.baseRevision,
        targetIds: input.targetIds,
      });
    },
    apply: async (input) => {
      const current = await projects.get(input.workspaceId, input.projectId);
      const applied = await service.apply({
        workspaceId: input.workspaceId,
        project: current.project,
        patchId: input.patchId,
      });
      const saved = await projects.saveGenerated({
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        baseRevision: current.revision,
        project: applied.project,
      });
      return {
        revision: saved.revision,
        changes: applied.changes,
        warnings: applied.warnings,
      };
    },
  };
};

const generatedItem = (
  sceneId: string,
  revision: number,
  warning?: "SAFE_TEMPLATE_FALLBACK",
): SceneGenerationItem => ({
  sceneId,
  status: "ready",
  revision,
  ...(warning === undefined ? {} : { warning }),
});

const sceneCoordinator = (
  provider: AiProvider,
  projects: AiProjectService,
): SceneGenerationCoordinator => ({
  generate: async (input) => {
    const current = await projects.get(input.workspaceId, input.projectId);
    if (current.revision !== input.baseRevision)
      throw new AppError(
        409,
        "PROJECT_REVISION_CONFLICT",
        "The project changed since this generation was confirmed.",
      );
    const storyPlan = StoryPlanSchema.parse(input.storyPlan);
    const service = new SceneGenerationService(provider);
    let project = current.project;
    let revision = current.revision;
    const scenes: SceneGenerationItem[] = [];
    for (const storyScene of storyPlan.scenes) {
      const result = await service.generate({
        project,
        storyPlan,
        sceneId: storyScene.id,
      });
      if (result.status === "failed") {
        scenes.push({
          sceneId: result.sceneId,
          status: "failed",
          reason: result.reason,
        });
        continue;
      }
      const saved = await projects.saveGenerated({
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        baseRevision: revision,
        project: result.project,
      });
      project = saved.project;
      revision = saved.revision;
      scenes.push(generatedItem(result.sceneId, revision, result.warning));
    }
    return { revision, scenes };
  },
});

export const createAiDependencies = (
  provider: AiProvider,
  projects: AiProjectService,
): AiDependencies => {
  const service = new StoryPlanService(provider);
  return {
    storyPlans: {
      generate: async ({ workspaceId, ...request }) => {
        await projects.get(workspaceId, request.projectId);
        return service.generate(request);
      },
    },
    scenes: sceneCoordinator(provider, projects),
    patches: patchCoordinator(provider, projects),
  };
};
