import { z } from "zod";

const idSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/);
const supportedProperty =
  "(?:text|x|y|x2|y2|width|height|radius|radiusX|radiusY|rotation|opacity|fill|color|stroke|strokeWidth|fontFamily|fontSize|fontWeight|lineHeight|letterSpacing|textAlign|maxWidth|pathProgress|strokeDashoffset|values|showLegend)";
const supportedPath = new RegExp(
  `^/scenes/[A-Za-z0-9][A-Za-z0-9._-]*/(?:durationFrames|nodes/[A-Za-z0-9][A-Za-z0-9._-]*/(?:props/${supportedProperty}|animations(?:/[0-9]+)?))$`,
);

const operationSchema = z
  .object({
    op: z.enum(["add", "remove", "replace"]),
    path: z.string().regex(supportedPath),
    value: z.unknown().optional(),
  })
  .strict()
  .superRefine((operation, context) => {
    if (operation.op !== "remove" && operation.value === undefined) {
      context.addIssue({
        code: "custom",
        message: "Operation requires a value.",
        path: ["value"],
      });
    }
    if (operation.op === "remove" && operation.value !== undefined) {
      context.addIssue({
        code: "custom",
        message: "Remove operation cannot carry a value.",
        path: ["value"],
      });
    }
  });

const AiPatchDataSchema = z
  .object({
    id: idSchema,
    baseRevision: z.number().int().nonnegative(),
    targetIds: z.array(idSchema).min(1),
    operations: z.array(operationSchema).min(1).max(100),
    reason: z.string().min(1).max(1_000),
    expectedVisualChange: z.string().min(1).max(1_000),
    warnings: z.array(z.string().min(1).max(500)).max(20),
  })
  .strict()
  .superRefine((patch, context) => {
    if (new Set(patch.targetIds).size !== patch.targetIds.length) {
      context.addIssue({
        code: "custom",
        message: "Target IDs must be unique.",
        path: ["targetIds"],
      });
    }
  });

export type AiPatch = z.infer<typeof AiPatchDataSchema>;
export const AiPatchSchema: z.ZodType<AiPatch> = AiPatchDataSchema;
