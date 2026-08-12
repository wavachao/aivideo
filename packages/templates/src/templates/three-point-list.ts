import type { AnimationTrack, Node, Scene } from "@scenesvg/schema";
import { z } from "zod";

import {
  brandColor,
  fitText,
  layoutKind,
  safeRect,
  stack,
  type LayoutRect,
} from "../layout.js";
import {
  parseTemplateSlots,
  type SceneTemplate,
  type TemplateInput,
} from "../types.js";

const slotsSchema = z
  .object({
    title: z.string().min(1).max(160),
    item1: z.string().min(1).max(180),
    item2: z.string().min(1).max(180),
    item3: z.string().min(1).max(180),
  })
  .strict();

const cardAreas = (
  input: TemplateInput,
  content: LayoutRect,
): readonly LayoutRect[] => {
  const kind = layoutKind(input.composition);
  if (kind === "landscape") {
    const width = (content.width - 48) / 3;
    return Array.from({ length: 3 }, (_, index) => ({
      ...content,
      x: content.x + index * (width + 24),
      width,
    }));
  }
  return stack(content, 3, kind === "portrait" ? 32 : 20);
};

const fadeTrack = (start: number): AnimationTrack => ({
  preset: "fade",
  property: "opacity",
  keyframes: [
    { frame: start, value: 0.75 },
    { frame: start + 12, value: 1, easing: "ease-out" },
  ],
});

const cardBackground = (
  input: TemplateInput,
  area: LayoutRect,
  index: number,
): Node => {
  const delay = index * 6;
  const itemNumber = String(index + 1);
  return {
    id: `${input.sceneId}-card-${itemNumber}`,
    name: `Card ${itemNumber}`,
    type: "rect",
    props: {
      x: area.x,
      y: area.y,
      width: area.width,
      height: area.height,
      radius: input.brand.radius,
      rotation: 0,
      opacity: 1,
      fill: brandColor("surface"),
      stroke: brandColor("surface"),
      strokeWidth: 0,
    },
    animations: [
      {
        preset: "stagger",
        property: "position",
        keyframes: [
          { frame: delay, value: [area.x, area.y + 32] },
          { frame: delay + 14, value: [area.x, area.y], easing: "ease-out" },
        ],
      },
    ],
  };
};

const cardNumber = (
  input: TemplateInput,
  area: LayoutRect,
  index: number,
): Node => ({
  id: `${input.sceneId}-number-${String(index + 1)}`,
  name: `Number ${String(index + 1)}`,
  type: "text",
  props: {
    x: area.x + 28,
    y: area.y + 28,
    rotation: 0,
    opacity: 1,
    text: String(index + 1).padStart(2, "0"),
    color: brandColor("accent"),
    fontFamily: input.brand.fonts.numeric,
    fontSize: 32,
    fontWeight: 800,
    lineHeight: 1,
    letterSpacing: 1,
    textAlign: "start",
    maxWidth: area.width - 56,
  },
  animations: [fadeTrack(index * 6 + 4)],
});

const cardText = (
  input: TemplateInput,
  area: LayoutRect,
  item: string,
  index: number,
): Node => ({
  id: `${input.sceneId}-item-${String(index + 1)}`,
  name: `Item ${String(index + 1)}`,
  type: "text",
  props: {
    x: area.x + 28,
    y: area.y + Math.min(area.height * 0.42, 96),
    rotation: 0,
    opacity: 1,
    text: item,
    color: brandColor("textPrimary"),
    fontFamily: input.brand.fonts.body,
    fontSize: layoutKind(input.composition) === "portrait" ? 40 : 32,
    fontWeight: 650,
    lineHeight: 1.15,
    letterSpacing: 0,
    textAlign: "start",
    maxWidth: area.width - 56,
  },
  animations: [fadeTrack(index * 6 + 8)],
});

const cardNodes = (
  input: TemplateInput,
  area: LayoutRect,
  item: string,
  index: number,
) => [
  cardBackground(input, area, index),
  cardNumber(input, area, index),
  cardText(input, area, item, index),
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

const titleNode = (
  input: TemplateInput,
  safe: LayoutRect,
  kind: ReturnType<typeof layoutKind>,
  titleHeight: number,
  text: string,
): Node => {
  const fontSize = fitText({
    text,
    maxWidth: safe.width,
    maxHeight: titleHeight - 24,
    preferredSize: kind === "portrait" ? 64 : kind === "landscape" ? 54 : 56,
    minSize: 32,
    lineHeight: 1.08,
  }).fontSize;
  return {
    id: `${input.sceneId}-title`,
    name: "Title",
    type: "text",
    props: {
      x: safe.x,
      y: safe.y,
      rotation: 0,
      opacity: 1,
      text,
      color: brandColor("textPrimary"),
      fontFamily: input.brand.fonts.display,
      fontSize,
      fontWeight: 800,
      lineHeight: 1.08,
      letterSpacing: -1,
      textAlign: "start",
      maxWidth: safe.width,
    },
    animations: [fadeTrack(0)],
  };
};

const createThreePointList = (input: TemplateInput): Scene => {
  const slots = parseTemplateSlots(slotsSchema, input.slots);
  const safe = safeRect(input.composition);
  const kind = layoutKind(input.composition);
  const titleHeight =
    kind === "portrait" ? 220 : kind === "landscape" ? 150 : 170;
  const content = {
    x: safe.x,
    y: safe.y + titleHeight,
    width: safe.width,
    height:
      kind === "landscape"
        ? Math.min(safe.height - titleHeight, safe.height * 0.42)
        : safe.height - titleHeight,
  };
  const areas = cardAreas(input, content);
  const items = [slots.item1, slots.item2, slots.item3];
  return {
    id: input.sceneId,
    purpose: "Process",
    templateId: "three-point-list",
    durationFrames: 120,
    nodes: [
      backgroundNode(input),
      titleNode(input, safe, kind, titleHeight, slots.title),
      ...areas.flatMap((area, index) =>
        cardNodes(input, area, items[index] ?? "", index),
      ),
    ],
  };
};

export const threePointListTemplate: SceneTemplate = {
  id: "three-point-list",
  slotSchema: slotsSchema,
  create: createThreePointList,
};
