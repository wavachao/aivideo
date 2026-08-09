import type { BrandTokens, Scene } from "@scenesvg/schema";
import type { z } from "zod";

export interface TemplateInput {
  readonly sceneId: string;
  readonly composition: { readonly width: number; readonly height: number };
  readonly slots: Record<string, string | number | readonly number[]>;
  readonly brand: BrandTokens;
}

export interface SceneTemplate {
  readonly id: string;
  readonly slotSchema: z.ZodType;
  create(input: TemplateInput): Scene;
}

export type TemplateErrorCode =
  "TEMPLATE_DUPLICATE" | "TEMPLATE_NOT_FOUND" | "TEMPLATE_SLOTS_INVALID";

export class TemplateError extends Error {
  readonly code: TemplateErrorCode;

  constructor(code: TemplateErrorCode) {
    super(`[${code}] Scene template operation failed.`);
    this.name = "TemplateError";
    this.code = code;
  }
}

export const parseTemplateSlots = <Schema extends z.ZodType>(
  schema: Schema,
  slots: TemplateInput["slots"],
): z.output<Schema> => {
  const result = schema.safeParse(slots);
  if (!result.success) {
    throw new TemplateError("TEMPLATE_SLOTS_INVALID");
  }
  return result.data;
};
