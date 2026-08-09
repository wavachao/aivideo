import { z } from "zod";

import { idSchema, ScenePurposeSchema } from "./primitives.js";

const storyFactSchema = z
  .object({
    id: idSchema,
    text: z.string().min(1).max(8_000),
    needsVerification: z.boolean(),
  })
  .strict();

const storySceneSchema = z
  .object({
    id: idSchema,
    purpose: ScenePurposeSchema,
    screenText: z.string().min(1).max(2_000),
    narration: z.string().max(8_000),
    visualStructure: idSchema,
    durationFrames: z.number().int().positive(),
    sourceFactIds: z.array(idSchema),
    locked: z.boolean(),
  })
  .strict();

const StoryPlanDataSchema = z
  .object({
    id: idSchema,
    audience: z.string().min(1).max(1_000),
    goal: z.string().min(1).max(1_000),
    language: z.string().min(2).max(35),
    fps: z.union([z.literal(24), z.literal(25), z.literal(30)]),
    targetDurationFrames: z.number().int().positive(),
    sourceFacts: z.array(storyFactSchema),
    scenes: z.array(storySceneSchema).min(2).max(20),
  })
  .strict();

export type StoryPlan = z.infer<typeof StoryPlanDataSchema>;

export const StoryPlanSchema: z.ZodType<StoryPlan> =
  StoryPlanDataSchema.superRefine((plan, context) => {
    const ids = new Set<string>();
    const register = (id: string, path: PropertyKey[]) => {
      if (ids.has(id)) {
        context.addIssue({
          code: "custom",
          message: "ID must be unique.",
          path,
        });
      }
      ids.add(id);
    };

    register(plan.id, ["id"]);
    plan.sourceFacts.forEach((fact, index) => {
      register(fact.id, ["sourceFacts", index, "id"]);
    });
    plan.scenes.forEach((scene, index) => {
      register(scene.id, ["scenes", index, "id"]);
    });

    const factIds = new Set(plan.sourceFacts.map((fact) => fact.id));
    plan.scenes.forEach((scene, sceneIndex) => {
      scene.sourceFactIds.forEach((factId, factIndex) => {
        if (!factIds.has(factId)) {
          context.addIssue({
            code: "custom",
            message: "Referenced source fact does not exist.",
            path: ["scenes", sceneIndex, "sourceFactIds", factIndex],
          });
        }
      });
    });
  });
