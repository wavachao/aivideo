import { StoryPlanSchema, type StoryPlan } from "@scenesvg/schema";
import { templateIds } from "@scenesvg/templates";

import { StoryPlanRequestSchema } from "./prompt-contract.js";
import {
  AiProviderError,
  type AiProvider,
  type StoryPlanRequest,
} from "./provider.js";
import { redactedAiText } from "./redaction.js";

export type AiLogEvent =
  | {
      readonly event: "story_plan_attempt";
      readonly inputHash: string;
      readonly attempt: number;
    }
  | {
      readonly event: "story_plan_result";
      readonly inputHash: string;
      readonly status: "valid" | "invalid";
    };

export interface AiEventLogger {
  record(event: AiLogEvent): void;
}

const silentLogger: AiEventLogger = { record: () => undefined };
const transientCodes = new Set(["TIMEOUT", "RATE_LIMITED", "UNAVAILABLE"]);
const numberTokens = (value: string): readonly string[] =>
  value.match(/\d+(?:[.,]\d+)*(?:%|％)?/gu) ?? [];
const hasUnsupportedNumber = (value: string, sourceText: string): boolean =>
  numberTokens(value).some((token) => !sourceText.includes(token));

const templateSet = new Set<string>(templateIds);
const templateByPurpose: Readonly<
  Record<string, (typeof templateIds)[number]>
> = {
  Hook: "hook-title",
  Context: "icon-grid",
  Claim: "quote",
  Evidence: "kpi",
  Process: "process",
  Comparison: "comparison",
  Transition: "timeline",
  Summary: "three-point-list",
  CTA: "cta",
};

const normalizeVisualStructures = (value: unknown): unknown => {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return value;
  const record = value as Readonly<Record<string, unknown>>;
  const scenesValue = record["scenes"];
  if (!Array.isArray(scenesValue)) return value;
  const scenes: readonly unknown[] = scenesValue;
  return {
    ...record,
    scenes: scenes.map((scene: unknown) => {
      if (typeof scene !== "object" || scene === null || Array.isArray(scene))
        return scene;
      const sceneRecord = scene as Readonly<Record<string, unknown>>;
      const visualStructure = sceneRecord["visualStructure"];
      if (
        typeof visualStructure === "string" &&
        templateSet.has(visualStructure)
      )
        return scene;
      const purpose = sceneRecord["purpose"];
      return {
        ...sceneRecord,
        visualStructure:
          typeof purpose === "string"
            ? (templateByPurpose[purpose] ?? "hook-title")
            : "hook-title",
      };
    }),
  };
};

export class AiOutputInvalidError extends Error {
  readonly code = "AI_OUTPUT_INVALID" as const;

  constructor() {
    super("AI_OUTPUT_INVALID");
    this.name = "AiOutputInvalidError";
  }
}

const markInventedNumbers = (
  plan: StoryPlan,
  sourceText: string,
): StoryPlan => {
  const sceneFactIds = new Set(
    plan.scenes
      .filter((scene) =>
        hasUnsupportedNumber(
          `${scene.screenText}\n${scene.narration}`,
          sourceText,
        ),
      )
      .flatMap((scene) => scene.sourceFactIds),
  );
  return {
    ...plan,
    sourceFacts: plan.sourceFacts.map((fact) => ({
      ...fact,
      needsVerification:
        fact.needsVerification ||
        hasUnsupportedNumber(fact.text, sourceText) ||
        sceneFactIds.has(fact.id),
    })),
  };
};

export class StoryPlanService {
  constructor(
    private readonly provider: AiProvider,
    private readonly logger: AiEventLogger = silentLogger,
  ) {}

  async generate(request: StoryPlanRequest): Promise<StoryPlan> {
    const input = StoryPlanRequestSchema.parse(request);
    const inputHash = redactedAiText(input.sourceText).sha256;
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      this.logger.record({ event: "story_plan_attempt", inputHash, attempt });
      try {
        const output = normalizeVisualStructures(
          await this.provider.generateStoryPlan(input),
        );
        const result = StoryPlanSchema.safeParse(output);
        if (!result.success) {
          this.logger.record({
            event: "story_plan_result",
            inputHash,
            status: "invalid",
          });
          throw new AiOutputInvalidError();
        }
        this.logger.record({
          event: "story_plan_result",
          inputHash,
          status: "valid",
        });
        return markInventedNumbers(result.data, input.sourceText);
      } catch (error) {
        if (
          error instanceof AiProviderError &&
          transientCodes.has(error.code) &&
          attempt === 1
        )
          continue;
        throw error;
      }
    }
    throw new AiProviderError("UNAVAILABLE");
  }
}
