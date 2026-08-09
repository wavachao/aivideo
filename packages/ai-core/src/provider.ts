import type { Project, StoryPlan } from "@scenesvg/schema";

export interface StoryPlanRequest {
  readonly projectId: string;
  readonly sourceText: string;
  readonly audience: string;
  readonly goal: string;
  readonly language: string;
  readonly fps: 24 | 25 | 30;
  readonly targetDurationFrames: number;
}

export interface SceneGenerationRequest {
  readonly projectId: string;
  readonly storyPlan: StoryPlan;
  readonly sceneId: string;
}

export interface PatchGenerationRequest {
  readonly project: Project;
  readonly instruction: string;
  readonly baseRevision: number;
  readonly targetIds: readonly string[];
}

export interface AiProvider {
  generateStoryPlan(input: StoryPlanRequest): Promise<unknown>;
  generateScene(input: SceneGenerationRequest): Promise<unknown>;
  generatePatch(input: PatchGenerationRequest): Promise<unknown>;
}

export type ScriptedAiValue = unknown;

export interface ScriptedAiResponses {
  readonly storyPlan?: readonly ScriptedAiValue[];
  readonly scene?: readonly ScriptedAiValue[];
  readonly patch?: readonly ScriptedAiValue[];
}

export type AiProviderErrorCode =
  "TIMEOUT" | "RATE_LIMITED" | "UNAVAILABLE" | "AUTHENTICATION_FAILED";

export class AiProviderError extends Error {
  constructor(readonly code: AiProviderErrorCode) {
    super(code);
    this.name = "AiProviderError";
  }
}
