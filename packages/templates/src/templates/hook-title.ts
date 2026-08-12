import type { AnimationTrack, Node, Scene } from "@scenesvg/schema";
import { z } from "zod";

import {
  brandColor,
  fitText,
  layoutKind,
  safeRect,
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
    eyebrow: z.string().min(1).max(80).optional(),
    title: z.string().min(1).max(240),
    subtitle: z.string().min(1).max(320).optional(),
  })
  .strict();

type HookSlots = z.output<typeof slotsSchema>;

interface HookMetrics {
  readonly safe: LayoutRect;
  readonly kind: LayoutKind;
  readonly titleTop: number;
  readonly titleHeight: number;
  readonly titleWidth: number;
  readonly titleSize: number;
}

const hookMetrics = (input: TemplateInput, title: string): HookMetrics => {
  const safe = safeRect(input.composition);
  const kind = layoutKind(input.composition);
  const titleTop = safe.y + safe.height * (kind === "portrait" ? 0.31 : 0.22);
  const titleHeight = safe.height * (kind === "landscape" ? 0.42 : 0.28);
  const titleWidth = safe.width * (kind === "landscape" ? 0.72 : 1);
  const titleSize = fitText({
    text: title,
    maxWidth: titleWidth,
    maxHeight: titleHeight,
    preferredSize: kind === "portrait" ? 108 : kind === "landscape" ? 96 : 88,
    minSize: 40,
    lineHeight: 1.05,
  }).fontSize;
  return { safe, kind, titleTop, titleHeight, titleWidth, titleSize };
};

const textAnimation = (x: number, y: number): readonly AnimationTrack[] => [
  {
    preset: "slide",
    property: "position",
    keyframes: [
      { frame: 0, value: [x, y + 48] },
      { frame: 16, value: [x, y], easing: "ease-out" },
    ],
  },
  {
    preset: "fade",
    property: "opacity",
    keyframes: [
      { frame: 0, value: 0.75 },
      { frame: 12, value: 1, easing: "ease-out" },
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

const accentNode = (input: TemplateInput, metrics: HookMetrics): Node => ({
  id: `${input.sceneId}-accent`,
  name: "Accent",
  type: "rect",
  props: {
    x: metrics.safe.x,
    y: metrics.titleTop - 32,
    width: metrics.kind === "landscape" ? 120 : 88,
    height: 12,
    radius: 6,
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
        { frame: 0, value: [0, 1] },
        { frame: 14, value: [1, 1], easing: "ease-out" },
      ],
    },
  ],
});

const textNode = (
  input: TemplateInput,
  metrics: HookMetrics,
  slots: HookSlots,
): Node => ({
  id: `${input.sceneId}-title`,
  name: "Title",
  type: "text",
  props: {
    x: metrics.safe.x,
    y: metrics.titleTop,
    rotation: 0,
    opacity: 1,
    text: slots.title,
    color: brandColor("textPrimary"),
    fontFamily: input.brand.fonts.display,
    fontSize: metrics.titleSize,
    fontWeight: 800,
    lineHeight: 1.05,
    letterSpacing: -1,
    textAlign: "start",
    maxWidth: metrics.titleWidth,
  },
  animations: [...textAnimation(metrics.safe.x, metrics.titleTop)],
});

const eyebrowNode = (
  input: TemplateInput,
  metrics: HookMetrics,
  text: string,
): Node => ({
  id: `${input.sceneId}-eyebrow`,
  name: "Eyebrow",
  type: "text",
  props: {
    x: metrics.safe.x,
    y: metrics.safe.y,
    rotation: 0,
    opacity: 1,
    text,
    color: brandColor("accent"),
    fontFamily: input.brand.fonts.body,
    fontSize: 32,
    fontWeight: 700,
    lineHeight: 1.1,
    letterSpacing: 2,
    textAlign: "start",
    maxWidth: metrics.safe.width,
  },
  animations: [...textAnimation(metrics.safe.x, metrics.safe.y)],
});

const subtitleNode = (
  input: TemplateInput,
  metrics: HookMetrics,
  text: string,
): Node => {
  const y = metrics.titleTop + metrics.titleHeight + 40;
  return {
    id: `${input.sceneId}-subtitle`,
    name: "Subtitle",
    type: "text",
    props: {
      x: metrics.safe.x,
      y,
      rotation: 0,
      opacity: 1,
      text,
      color: brandColor("textSecondary"),
      fontFamily: input.brand.fonts.body,
      fontSize: metrics.kind === "portrait" ? 42 : 36,
      fontWeight: 500,
      lineHeight: 1.25,
      letterSpacing: 0,
      textAlign: "start",
      maxWidth: metrics.titleWidth,
    },
    animations: [...textAnimation(metrics.safe.x, y)],
  };
};

const supportingTextNodes = (
  input: TemplateInput,
  metrics: HookMetrics,
  slots: HookSlots,
) => [
  ...(slots.eyebrow === undefined
    ? []
    : [eyebrowNode(input, metrics, slots.eyebrow)]),
  ...(slots.subtitle === undefined
    ? []
    : [subtitleNode(input, metrics, slots.subtitle)]),
];

const createHookTitle = (input: TemplateInput): Scene => {
  const slots = parseTemplateSlots(slotsSchema, input.slots);
  const metrics = hookMetrics(input, slots.title);
  return {
    id: input.sceneId,
    purpose: "Hook",
    templateId: "hook-title",
    durationFrames: 90,
    nodes: [
      backgroundNode(input),
      accentNode(input, metrics),
      textNode(input, metrics, slots),
      ...supportingTextNodes(input, metrics, slots),
    ],
  };
};

export const hookTitleTemplate: SceneTemplate = {
  id: "hook-title",
  slotSchema: slotsSchema,
  create: createHookTitle,
};
