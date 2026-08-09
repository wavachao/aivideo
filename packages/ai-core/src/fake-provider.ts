import { createHash } from "node:crypto";

import type {
  AiProvider,
  ScriptedAiResponses,
  ScriptedAiValue,
  StoryPlanRequest,
} from "./provider.js";

const digest = (input: StoryPlanRequest): string =>
  createHash("sha256").update(JSON.stringify(input)).digest("hex");

const deterministicStoryPlan = (input: StoryPlanRequest) => {
  const hash = digest(input);
  const factId = `fact-${hash.slice(0, 12)}`;
  return {
    id: `story-${hash.slice(0, 12)}`,
    audience: input.audience,
    goal: input.goal,
    language: input.language,
    fps: input.fps,
    targetDurationFrames: input.targetDurationFrames,
    sourceFacts: [
      { id: factId, text: input.sourceText, needsVerification: false },
    ],
    scenes: [
      {
        id: `scene-${hash.slice(12, 24)}-hook`,
        purpose: "Hook",
        screenText: input.goal,
        narration: input.sourceText.slice(0, 500),
        visualStructure: "hook-title",
        durationFrames: Math.floor(input.targetDurationFrames / 2),
        sourceFactIds: [factId],
        locked: false,
      },
      {
        id: `scene-${hash.slice(24, 36)}-summary`,
        purpose: "Summary",
        screenText: "Key takeaway",
        narration: input.sourceText.slice(0, 500),
        visualStructure: "three-point-list",
        durationFrames: Math.ceil(input.targetDurationFrames / 2),
        sourceFactIds: [factId],
        locked: false,
      },
    ],
  };
};

const next = (queue: ScriptedAiValue[], fallback: () => unknown): unknown => {
  if (queue.length === 0) return fallback();
  const value = queue.shift();
  if (value instanceof Error) throw value;
  return value;
};

const promisedNext = (
  queue: ScriptedAiValue[],
  fallback: () => unknown,
): Promise<unknown> => {
  try {
    return Promise.resolve(next(queue, fallback));
  } catch (error) {
    return Promise.reject(
      error instanceof Error ? error : new Error("FAKE_PROVIDER_FAILURE"),
    );
  }
};

export class FakeAiProvider implements AiProvider {
  readonly networkRequestCount = 0;
  storyPlanCalls = 0;
  sceneCalls = 0;
  patchCalls = 0;
  readonly #storyPlans: ScriptedAiValue[];
  readonly #scenes: ScriptedAiValue[];
  readonly #patches: ScriptedAiValue[];

  constructor(script: ScriptedAiResponses = {}) {
    this.#storyPlans = [...(script.storyPlan ?? [])];
    this.#scenes = [...(script.scene ?? [])];
    this.#patches = [...(script.patch ?? [])];
  }

  generateStoryPlan(input: StoryPlanRequest): Promise<unknown> {
    this.storyPlanCalls += 1;
    return promisedNext(this.#storyPlans, () => deterministicStoryPlan(input));
  }

  generateScene(): Promise<unknown> {
    this.sceneCalls += 1;
    return promisedNext(this.#scenes, () => ({}));
  }

  generatePatch(): Promise<unknown> {
    this.patchCalls += 1;
    return promisedNext(this.#patches, () => ({}));
  }
}
