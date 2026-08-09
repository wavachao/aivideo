import type { Node, Scene } from "@scenesvg/schema";
import { z } from "zod";

import { brandColor, fitText, safeRect } from "../layout.js";
import {
  parseTemplateSlots,
  type SceneTemplate,
  type TemplateInput,
} from "../types.js";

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

type Slots = z.output<typeof slotsSchema>;

interface TemplateConfig {
  readonly id: string;
  readonly purpose: Scene["purpose"];
  readonly chartType?: "bar" | "line" | "donut";
  readonly variant: "cards" | "quote" | "icons" | "cta" | "chart";
}

const background = (input: TemplateInput): Node => ({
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

const titleNode = (input: TemplateInput, slots: Slots): Node => {
  const safe = safeRect(input.composition);
  const fit = fitText({
    text: slots.title,
    maxWidth: safe.width,
    maxHeight: safe.height * 0.22,
    preferredSize: 72,
    minSize: 36,
    lineHeight: 1.08,
  });
  return {
    id: `${input.sceneId}-title`,
    name: "Title",
    type: "text",
    props: {
      x: safe.x,
      y: safe.y,
      rotation: 0,
      opacity: 1,
      text: slots.title,
      color: brandColor("textPrimary"),
      fontFamily: input.brand.fonts.display,
      fontSize: fit.fontSize,
      fontWeight: 800,
      lineHeight: 1.08,
      letterSpacing: -1,
      textAlign: "start",
      maxWidth: safe.width,
    },
    animations: [
      {
        preset: "fade",
        property: "opacity",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 14, value: 1, easing: "ease-out" },
        ],
      },
    ],
  };
};

const cardLayout = (input: TemplateInput, index: number) => {
  const safe = safeRect(input.composition);
  const portrait = input.composition.height > input.composition.width * 1.2;
  const gap = portrait ? 24 : 18;
  const width = portrait ? safe.width : (safe.width - gap * 2) / 3;
  const height = portrait
    ? (safe.height * 0.54 - gap * 2) / 3
    : safe.height * 0.34;
  const startY = safe.y + safe.height * (portrait ? 0.31 : 0.38);
  return {
    x: portrait ? safe.x : safe.x + index * (width + gap),
    y: portrait ? startY + index * (height + gap) : startY,
    width,
    height,
    padding: portrait ? 24 : 18,
    fontSize: portrait ? 38 : 32,
  };
};

const cardNodes = (input: TemplateInput, slots: Slots): Node[] => {
  const labels = [slots.item1, slots.item2, slots.item3].map(
    (value, index) => value ?? `步骤 ${String(index + 1)}`,
  );
  return labels.flatMap((text, index) => {
    const layout = cardLayout(input, index);
    return [
      {
        id: `${input.sceneId}-card-${String(index + 1)}`,
        name: `Card ${String(index + 1)}`,
        type: "rect",
        props: {
          x: layout.x,
          y: layout.y,
          width: layout.width,
          height: layout.height,
          radius: input.brand.radius,
          rotation: 0,
          opacity: 1,
          fill: brandColor("surface"),
          stroke: brandColor("accent"),
          strokeWidth: 2,
        },
        animations: [],
      },
      {
        id: `${input.sceneId}-item-${String(index + 1)}`,
        name: `Item ${String(index + 1)}`,
        type: "text",
        props: {
          x: layout.x + layout.padding,
          y: layout.y + layout.padding,
          rotation: 0,
          opacity: 1,
          text,
          color: brandColor("textPrimary"),
          fontFamily: input.brand.fonts.body,
          fontSize: layout.fontSize,
          fontWeight: 650,
          lineHeight: 1.2,
          letterSpacing: 0,
          textAlign: "start",
          maxWidth: layout.width - layout.padding * 2,
        },
        animations: [],
      },
    ] as Node[];
  });
};

const quoteNodes = (input: TemplateInput, slots: Slots): Node[] => {
  const safe = safeRect(input.composition);
  return [
    {
      id: `${input.sceneId}-quote`,
      name: "Quote",
      type: "text",
      props: {
        x: safe.x,
        y: safe.y + safe.height * 0.34,
        rotation: 0,
        opacity: 1,
        text: slots.quote ?? slots.subtitle ?? slots.title,
        color: brandColor("accent"),
        fontFamily: input.brand.fonts.display,
        fontSize: 48,
        fontWeight: 700,
        lineHeight: 1.18,
        letterSpacing: 0,
        textAlign: "start",
        maxWidth: safe.width,
      },
      animations: [],
    },
  ];
};

const chartNodes = (
  input: TemplateInput,
  slots: Slots,
  chartType: "bar" | "line" | "donut",
): Node[] => {
  const safe = safeRect(input.composition);
  const labels = (slots.labels ?? "一,二,三")
    .split(",")
    .map((value) => value.trim());
  const values = slots.values ?? [12, 24, 36];
  return [
    {
      id: `${input.sceneId}-chart`,
      name: "Chart",
      type: "chart",
      props: {
        x: safe.x,
        y: safe.y + safe.height * 0.3,
        rotation: 0,
        opacity: 1,
        width: safe.width,
        height: safe.height * 0.58,
        chartType,
        labels,
        series: [
          {
            id: `${input.sceneId}-series-1`,
            label: slots.label ?? slots.title,
            values,
            color: brandColor("accent"),
          },
        ],
        showLegend: true,
      },
      animations: [
        {
          preset: "pop",
          property: "scale",
          keyframes: [
            { frame: 0, value: [0.9, 0.9] },
            { frame: 18, value: [1, 1], easing: "ease-out" },
          ],
        },
      ],
    },
  ];
};

const iconNodes = (input: TemplateInput): Node[] => {
  const safe = safeRect(input.composition);
  return Array.from({ length: 4 }, (_, index) => ({
    id: `${input.sceneId}-icon-${String(index + 1)}`,
    name: `Icon ${String(index + 1)}`,
    type: "icon",
    props: {
      x: safe.x + (index % 2) * safe.width * 0.5,
      y: safe.y + safe.height * (0.35 + Math.floor(index / 2) * 0.25),
      width: 72,
      height: 72,
      rotation: 0,
      opacity: 1,
      fill: brandColor("accent"),
      pathData: "M8 8 H56 V56 H8 Z M20 32 H44",
    },
    animations: [],
  }));
};

const createNodes = (
  config: TemplateConfig,
  input: TemplateInput,
  slots: Slots,
): Node[] => {
  if (config.variant === "chart")
    return chartNodes(input, slots, config.chartType ?? "bar");
  if (config.variant === "quote" || config.variant === "cta")
    return quoteNodes(input, slots);
  if (config.variant === "icons") return iconNodes(input);
  return cardNodes(input, slots);
};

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
      nodes: [
        background(input),
        titleNode(input, slots),
        ...createNodes(config, input, slots),
      ],
    };
  },
});
