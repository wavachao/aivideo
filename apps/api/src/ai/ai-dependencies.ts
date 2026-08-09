import {
  StoryPlanService,
  type AiProvider,
  type StoryPlanRequest,
} from "@scenesvg/ai-core";
import type { StoryPlan } from "@scenesvg/schema";

export interface ScopedStoryPlanRequest extends StoryPlanRequest {
  readonly workspaceId: string;
}

export interface StoryPlanGenerator {
  generate(input: ScopedStoryPlanRequest): Promise<StoryPlan>;
}

export interface AiDependencies {
  readonly storyPlans: StoryPlanGenerator;
}

export type ProjectAuthorizer = (
  workspaceId: string,
  projectId: string,
) => Promise<void>;

export const createAiDependencies = (
  provider: AiProvider,
  authorize: ProjectAuthorizer,
): AiDependencies => {
  const service = new StoryPlanService(provider);
  return {
    storyPlans: {
      generate: async ({ workspaceId, ...request }) => {
        await authorize(workspaceId, request.projectId);
        return service.generate(request);
      },
    },
  };
};
