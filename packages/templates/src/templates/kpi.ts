import type { AnimationTrack, Node, Scene } from "@scenesvg/schema";
import { z } from "zod";

import {
  brandColor,
  layoutKind,
  safeRect,
  split,
  type LayoutKind,
  type LayoutRect,
} from "../layout.js";
import {
  parseTemplateSlots,
  type SceneTemplate,
  type TemplateInput,
} from "../types.js";

const slotsSchema = z
  .object({
    label: z.string().min(1).max(120),
    value: z.union([z.string().min(1).max(80), z.number()]),
    context: z.string().min(1).max(240).optional(),
  })
  .strict();

type KpiSlots = z.output<typeof slotsSchema>;

interface KpiMetrics {
  readonly safe: LayoutRect;
  readonly content: LayoutRect;
  readonly kind: LayoutKind;
  readonly valueY: number;
  readonly valueSize: number;
}

const metricsFor = (input: TemplateInput): KpiMetrics => {
  const safe = safeRect(input.composition);
  const kind = layoutKind(input.composition);
  return {
    safe,
    kind,
    content: kind === "landscape" ? split(safe, 0.62, 64).leading : safe,
    valueY: safe.y + safe.height * (kind === "portrait" ? 0.38 : 0.32),
    valueSize: kind === "portrait" ? 180 : kind === "landscape" ? 160 : 144,
  };
};

const fade = (delay: number): readonly AnimationTrack[] => [
  {
    preset: "fade",
    property: "opacity",
    keyframes: [
      { frame: delay, value: 0.35 },
      { frame: delay + 12, value: 1, easing: "ease-out" },
    ],
  },
];

const backgroundNode = (input: TemplateInput): Node => ({
  id: `${input.sceneId}-background`,
  name: "Background",
  type: "rect",
  props: {
    x: 0,
    y: 0,
    width: input.composition.width,
    height: input.composition.height,
    rotation: 0,
    opacity: 1,
    fill: brandColor("background"),
    stroke: brandColor("background"),
    strokeWidth: 0,
  },
  animations: [],
});

const labelNode = (
  input: TemplateInput,
  metrics: KpiMetrics,
  text: string,
): Node => ({
  id: `${input.sceneId}-label`,
  name: "Label",
  type: "text",
  props: {
    x: metrics.content.x,
    y: metrics.safe.y,
    rotation: 0,
    opacity: 1,
    text,
    color: brandColor("textSecondary"),
    fontFamily: input.brand.fonts.body,
    fontSize: 36,
    fontWeight: 700,
    lineHeight: 1.1,
    letterSpacing: 1,
    textAlign: "start",
    maxWidth: metrics.content.width,
  },
  animations: [...fade(0)],
});

const valueAnimations = (value: string | number): readonly AnimationTrack[] =>
  typeof value === "number"
    ? [
        {
          preset: "count-up",
          property: "numberValue",
          keyframes: [
            { frame: 8, value: 0 },
            { frame: 34, value, easing: "ease-out" },
          ],
        },
        ...fade(8),
      ]
    : fade(8);

const valueNode = (
  input: TemplateInput,
  metrics: KpiMetrics,
  value: string | number,
): Node => ({
  id: `${input.sceneId}-value`,
  name: "Value",
  type: "text",
  props: {
    x: metrics.content.x,
    y: metrics.valueY,
    rotation: 0,
    opacity: 1,
    text: String(value),
    color: brandColor("accent"),
    fontFamily: input.brand.fonts.numeric,
    fontSize: metrics.valueSize,
    fontWeight: 800,
    lineHeight: 1,
    letterSpacing: -3,
    textAlign: "start",
    maxWidth: metrics.content.width,
  },
  animations: [...valueAnimations(value)],
});

const ruleNode = (input: TemplateInput, metrics: KpiMetrics): Node => ({
  id: `${input.sceneId}-rule`,
  name: "Accent rule",
  type: "rect",
  props: {
    x: metrics.content.x,
    y: metrics.valueY + metrics.valueSize + 28,
    width: metrics.content.width,
    height: 8,
    radius: 4,
    rotation: 0,
    opacity: 1,
    fill: brandColor("accent"),
    stroke: brandColor("accent"),
    strokeWidth: 0,
  },
  animations: [
    {
      preset: "wipe",
      property: "scale",
      keyframes: [
        { frame: 12, value: [0, 1] },
        { frame: 30, value: [1, 1], easing: "ease-out" },
      ],
    },
  ],
});

const contextNode = (
  input: TemplateInput,
  metrics: KpiMetrics,
  text: string,
): Node => ({
  id: `${input.sceneId}-context`,
  name: "Context",
  type: "text",
  props: {
    x: metrics.content.x,
    y: metrics.valueY + metrics.valueSize + 72,
    rotation: 0,
    opacity: 1,
    text,
    color: brandColor("textPrimary"),
    fontFamily: input.brand.fonts.body,
    fontSize: metrics.kind === "portrait" ? 42 : 34,
    fontWeight: 500,
    lineHeight: 1.2,
    letterSpacing: 0,
    textAlign: "start",
    maxWidth: metrics.content.width,
  },
  animations: [...fade(18)],
});

const nodesFor = (
  input: TemplateInput,
  metrics: KpiMetrics,
  slots: KpiSlots,
): Node[] => [
  backgroundNode(input),
  labelNode(input, metrics, slots.label),
  valueNode(input, metrics, slots.value),
  ruleNode(input, metrics),
  ...(slots.context === undefined
    ? []
    : [contextNode(input, metrics, slots.context)]),
];

const createKpi = (input: TemplateInput): Scene => {
  const slots = parseTemplateSlots(slotsSchema, input.slots);
  const metrics = metricsFor(input);
  return {
    id: input.sceneId,
    purpose: "Evidence",
    templateId: "kpi",
    durationFrames: 90,
    nodes: nodesFor(input, metrics, slots),
  };
};

export const kpiTemplate: SceneTemplate = {
  id: "kpi",
  slotSchema: slotsSchema,
  create: createKpi,
};
