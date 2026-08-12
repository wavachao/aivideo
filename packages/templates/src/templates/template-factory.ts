import type { Scene } from "@scenesvg/schema";
import { z } from "zod";

import { parseTemplateSlots, type SceneTemplate } from "../types.js";
import { buildTemplateNodes } from "./template-visuals.js";

const slotsSchema = z
  .object({
    title: z.string().min(1).max(400),
    subtitle: z.string().max(500).optional(),
    quote: z.string().max(800).optional(),
    author: z.string().max(120).optional(),
    cta: z.string().max(120).optional(),
    item1: z.string().max(300).optional(),
    item2: z.string().max(300).optional(),
    item3: z.string().max(300).optional(),
    label: z.string().max(200).optional(),
    value: z.number().optional(),
    labels: z.string().max(500).optional(),
    values: z.array(z.number()).min(1).max(20).optional(),
  })
  .strict();

export type GenericTemplateSlots = z.output<typeof slotsSchema>;
export type GenericTemplateVariant =
  "comparison" | "timeline" | "process" | "quote" | "icons" | "cta" | "chart";

interface TemplateConfig {
  readonly id: string;
  readonly purpose: Scene["purpose"];
  readonly chartType?: "bar" | "line" | "donut";
  readonly variant: GenericTemplateVariant;
}

export const createTemplate = (config: TemplateConfig): SceneTemplate => ({
  id: config.id,
  slotSchema: slotsSchema,
  create: (input): Scene => {
    const slots = parseTemplateSlots(slotsSchema, input.slots);
    return {
      id: input.sceneId,
      purpose: config.purpose,
      templateId: config.id,
      durationFrames: 90,
      nodes: buildTemplateNodes(input, slots, config),
    };
  },
});
