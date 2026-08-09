import { ScenePurposeSchema } from "@scenesvg/schema";
import { templateIds } from "@scenesvg/templates";
import { z } from "zod";

import type { StoryPlanRequest } from "./provider.js";

export const STORY_PLAN_PROMPT_CONTRACT = Object.freeze({
  output: "JSON data only; never return SVG, HTML, CSS, or JavaScript.",
  purposes: ScenePurposeSchema.options,
  templates: templateIds,
  sceneCount: { minimum: 2, maximum: 20 },
  provenance:
    "Every scene must reference source fact IDs. Mark unsupported numbers for verification.",
});

export const StoryPlanRequestSchema = z
  .object({
    projectId: z.string().min(1).max(200),
    sourceText: z.string().min(50).max(8_000),
    audience: z.string().min(1).max(1_000),
    goal: z.string().min(1).max(1_000),
    language: z.string().min(2).max(35),
    fps: z.union([z.literal(24), z.literal(25), z.literal(30)]),
    targetDurationFrames: z.number().int().positive(),
  })
  .strict() satisfies z.ZodType<StoryPlanRequest>;
