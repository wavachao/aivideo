import { z } from "zod";

import { AnimationTrackSchema } from "./animation.js";
import {
  ColorValueSchema,
  finiteNumberSchema,
  frameSchema,
  idSchema,
  ScenePurposeSchema,
} from "./primitives.js";

const transformFields = {
  x: finiteNumberSchema,
  y: finiteNumberSchema,
  rotation: finiteNumberSchema,
  opacity: z.number().min(0).max(1),
};

const paintFields = {
  fill: ColorValueSchema,
  stroke: ColorValueSchema,
  strokeWidth: z.number().nonnegative(),
};

const nodeBase = {
  id: idSchema,
  name: z.string().min(1).max(256).optional(),
  locked: z.boolean().optional(),
  hidden: z.boolean().optional(),
  sourceFactIds: z.array(idSchema).optional(),
  animations: z.array(AnimationTrackSchema),
};

const textNodeSchema = z
  .object({
    ...nodeBase,
    type: z.literal("text"),
    props: z
      .object({
        ...transformFields,
        text: z.string().max(8_000),
        color: ColorValueSchema,
        fontFamily: z.string().min(1).max(256),
        fontSize: z.number().positive(),
        fontWeight: z.number().int().min(100).max(900),
        lineHeight: z.number().positive(),
        letterSpacing: finiteNumberSchema,
        textAlign: z.enum(["start", "center", "end"]),
        maxWidth: z.number().positive(),
      })
      .strict(),
  })
  .strict();

const rectNodeSchema = z
  .object({
    ...nodeBase,
    type: z.literal("rect"),
    props: z
      .object({
        ...transformFields,
        ...paintFields,
        width: z.number().nonnegative(),
        height: z.number().nonnegative(),
        radius: z.number().nonnegative().optional(),
      })
      .strict(),
  })
  .strict();

const ellipseNodeSchema = z
  .object({
    ...nodeBase,
    type: z.literal("ellipse"),
    props: z
      .object({
        ...transformFields,
        ...paintFields,
        radiusX: z.number().nonnegative(),
        radiusY: z.number().nonnegative(),
      })
      .strict(),
  })
  .strict();

const lineNodeSchema = z
  .object({
    ...nodeBase,
    type: z.literal("line"),
    props: z
      .object({
        ...transformFields,
        x2: finiteNumberSchema,
        y2: finiteNumberSchema,
        stroke: ColorValueSchema,
        strokeWidth: z.number().nonnegative(),
        strokeDashoffset: finiteNumberSchema.optional(),
      })
      .strict(),
  })
  .strict();

const pathNodeSchema = z
  .object({
    ...nodeBase,
    type: z.literal("path"),
    props: z
      .object({
        ...transformFields,
        ...paintFields,
        d: z.string().min(1).max(200_000),
        pathProgress: z.number().min(0).max(1).optional(),
        strokeDashoffset: finiteNumberSchema.optional(),
      })
      .strict(),
  })
  .strict();

const iconNodeSchema = z
  .object({
    ...nodeBase,
    type: z.literal("icon"),
    props: z
      .object({
        ...transformFields,
        width: z.number().nonnegative(),
        height: z.number().nonnegative(),
        fill: ColorValueSchema,
        assetId: idSchema.optional(),
        pathData: z.string().min(1).max(200_000).optional(),
      })
      .strict()
      .refine(
        (value) => value.assetId !== undefined || value.pathData !== undefined,
        {
          message: "Icon requires controlled assetId or pathData.",
        },
      ),
  })
  .strict();

const imageNodeSchema = z
  .object({
    ...nodeBase,
    type: z.literal("image"),
    props: z
      .object({
        ...transformFields,
        assetId: idSchema,
        width: z.number().nonnegative(),
        height: z.number().nonnegative(),
        fit: z.enum(["contain", "cover", "fill"]).optional(),
      })
      .strict(),
  })
  .strict();

const groupNodeSchema = z
  .object({
    ...nodeBase,
    type: z.literal("group"),
    props: z
      .object({
        ...transformFields,
        scaleX: finiteNumberSchema,
        scaleY: finiteNumberSchema,
        childIds: z.array(idSchema).min(1),
      })
      .strict(),
  })
  .strict();

const chartNodeSchema = z
  .object({
    ...nodeBase,
    type: z.literal("chart"),
    props: z
      .object({
        ...transformFields,
        width: z.number().positive(),
        height: z.number().positive(),
        chartType: z.enum(["bar", "line", "pie", "donut"]),
        labels: z.array(z.string().max(256)).min(1),
        series: z
          .array(
            z
              .object({
                id: idSchema,
                label: z.string().max(256),
                values: z.array(finiteNumberSchema).min(1),
                color: ColorValueSchema,
              })
              .strict(),
          )
          .min(1),
        showLegend: z.boolean(),
      })
      .strict(),
  })
  .strict();

const maskNodeSchema = z
  .object({
    ...nodeBase,
    type: z.literal("mask"),
    props: z
      .object({
        ...transformFields,
        contentNodeId: idSchema,
        maskNodeId: idSchema,
      })
      .strict(),
  })
  .strict();

export const NodeSchema = z.discriminatedUnion("type", [
  textNodeSchema,
  rectNodeSchema,
  ellipseNodeSchema,
  lineNodeSchema,
  pathNodeSchema,
  iconNodeSchema,
  imageNodeSchema,
  groupNodeSchema,
  chartNodeSchema,
  maskNodeSchema,
]);

export const SceneSchema = z
  .object({
    id: idSchema,
    purpose: ScenePurposeSchema,
    templateId: idSchema,
    durationFrames: frameSchema.positive(),
    locked: z.boolean().optional(),
    nodes: z.array(NodeSchema).max(150),
  })
  .strict();

export type Node = z.infer<typeof NodeSchema>;
export type Scene = z.infer<typeof SceneSchema>;
