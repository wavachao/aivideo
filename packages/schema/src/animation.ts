import { z } from "zod";

import {
  ColorValueSchema,
  finiteNumberSchema,
  frameSchema,
  idSchema,
} from "./primitives.js";

export const NamedEasingSchema = z.enum([
  "linear",
  "ease-in",
  "ease-out",
  "ease-in-out",
  "spring-soft",
]);

export const EasingSchema = z.union([
  NamedEasingSchema,
  z
    .object({
      type: z.literal("cubic-bezier"),
      x1: z.number().min(0).max(1),
      y1: finiteNumberSchema,
      x2: z.number().min(0).max(1),
      y2: finiteNumberSchema,
    })
    .strict(),
]);

const keyframeBase = {
  frame: frameSchema,
  easing: EasingSchema.optional(),
  hold: z.boolean().optional(),
};

const scalarKeyframeSchema = z
  .object({ ...keyframeBase, value: finiteNumberSchema })
  .strict();
const vectorKeyframeSchema = z
  .object({
    ...keyframeBase,
    value: z.tuple([finiteNumberSchema, finiteNumberSchema]),
  })
  .strict();
const colorKeyframeSchema = z
  .object({ ...keyframeBase, value: ColorValueSchema })
  .strict();

const trackBase = {
  id: idSchema.optional(),
  preset: z.string().min(1).max(64).optional(),
};

const scalarTrack = <const Property extends string>(property: Property) =>
  z
    .object({
      ...trackBase,
      property: z.literal(property),
      keyframes: z.array(scalarKeyframeSchema).min(1),
    })
    .strict();

const vectorTrack = <const Property extends string>(property: Property) =>
  z
    .object({
      ...trackBase,
      property: z.literal(property),
      keyframes: z.array(vectorKeyframeSchema).min(1),
    })
    .strict();

const colorTrack = <const Property extends string>(property: Property) =>
  z
    .object({
      ...trackBase,
      property: z.literal(property),
      keyframes: z.array(colorKeyframeSchema).min(1),
    })
    .strict();

export const AnimationTrackSchema = z.discriminatedUnion("property", [
  vectorTrack("position"),
  vectorTrack("scale"),
  scalarTrack("rotation"),
  scalarTrack("opacity"),
  colorTrack("fill"),
  colorTrack("stroke"),
  scalarTrack("strokeDashoffset"),
  scalarTrack("pathProgress"),
  scalarTrack("textReveal"),
  scalarTrack("numberValue"),
]);

export type AnimationTrack = z.infer<typeof AnimationTrackSchema>;
export type AnimatableValue = AnimationTrack["keyframes"][number]["value"];
export type Easing = z.infer<typeof EasingSchema>;
