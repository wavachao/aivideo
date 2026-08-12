import type { AnimationTrack, Node } from "@scenesvg/schema";

import { brandColor, fitText, layoutKind, safeRect } from "../layout.js";
import type { TemplateInput } from "../types.js";
import type {
  GenericTemplateSlots,
  GenericTemplateVariant,
} from "./template-factory.js";

interface VisualConfig {
  readonly id: string;
  readonly variant: GenericTemplateVariant;
  readonly chartType?: "bar" | "line" | "donut";
}

interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

const enter = (start: number): AnimationTrack => ({
  preset: "fade",
  property: "opacity",
  keyframes: [
    { frame: start, value: 0.35 },
    { frame: start + 12, value: 1, easing: "ease-out" },
  ],
});

const rectNode = (
  input: TemplateInput,
  id: string,
  name: string,
  area: Rect,
  fill: "surface" | "accent" | "background",
  radius = input.brand.radius,
  stroke: "surface" | "accent" | "background" = fill,
): Node => ({
  id: `${input.sceneId}-${id}`,
  name,
  type: "rect",
  props: {
    ...area,
    radius,
    rotation: 0,
    opacity: 1,
    fill: brandColor(fill),
    stroke: brandColor(stroke),
    strokeWidth: stroke === fill ? 0 : 2,
  },
  animations: [],
});

const textNode = (
  input: TemplateInput,
  id: string,
  name: string,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  fontSize: number,
  options: {
    color?: "textPrimary" | "textSecondary" | "accent";
    weight?: number;
    family?: "display" | "body" | "numeric";
    align?: "start" | "center" | "end";
    animationDelay?: number;
  } = {},
): Node => ({
  id: `${input.sceneId}-${id}`,
  name,
  type: "text",
  props: {
    x,
    y,
    rotation: 0,
    opacity: 1,
    text,
    color: brandColor(options.color ?? "textPrimary"),
    fontFamily: input.brand.fonts[options.family ?? "body"],
    fontSize,
    fontWeight: options.weight ?? 600,
    lineHeight: 1.16,
    letterSpacing: options.family === "numeric" ? 1 : 0,
    textAlign: options.align ?? "start",
    maxWidth,
  },
  animations:
    options.animationDelay === undefined ? [] : [enter(options.animationDelay)],
});

const lineNode = (
  input: TemplateInput,
  id: string,
  name: string,
  x: number,
  y: number,
  x2: number,
  y2: number,
  width = 4,
): Node => ({
  id: `${input.sceneId}-${id}`,
  name,
  type: "line",
  props: {
    x,
    y,
    x2,
    y2,
    rotation: 0,
    opacity: 1,
    stroke: brandColor("accent"),
    strokeWidth: width,
  },
  animations: [],
});

const chrome = (
  input: TemplateInput,
  slots: GenericTemplateSlots,
  config: VisualConfig,
): Node[] => {
  const safe = safeRect(input.composition);
  const kind = layoutKind(input.composition);
  const titleSize = fitText({
    text: slots.title,
    maxWidth: safe.width * (kind === "landscape" ? 0.78 : 1),
    maxHeight: kind === "portrait" ? 210 : 142,
    preferredSize: kind === "portrait" ? 66 : 58,
    minSize: 36,
    lineHeight: 1.08,
  }).fontSize;
  const chapter = config.id.replaceAll("-", " · ").toUpperCase();
  return [
    rectNode(
      input,
      "background",
      "Background",
      {
        x: 0,
        y: 0,
        width: input.composition.width,
        height: input.composition.height,
      },
      "background",
      0,
    ),
    rectNode(
      input,
      "chapter-rule",
      "Chapter rule",
      { x: safe.x, y: safe.y, width: 56, height: 8 },
      "accent",
      4,
    ),
    textNode(
      input,
      "chapter",
      "Chapter",
      chapter,
      safe.x + 76,
      safe.y,
      safe.width - 76,
      32,
      {
        color: "textSecondary",
        weight: 700,
        family: "numeric",
      },
    ),
    textNode(
      input,
      "title",
      "Title",
      slots.title,
      safe.x,
      safe.y + 56,
      safe.width,
      titleSize,
      {
        weight: 800,
        family: "display",
        animationDelay: 0,
      },
    ),
    textNode(
      input,
      "footer",
      "Footer",
      "SCENESVG  /  EDITABLE MOTION",
      safe.x,
      safe.y + safe.height - 34,
      safe.width,
      32,
      {
        color: "textSecondary",
        family: "numeric",
        weight: 600,
      },
    ),
  ];
};

const contentTop = (input: TemplateInput) => {
  const safe = safeRect(input.composition);
  return (
    safe.y +
    safe.height * (layoutKind(input.composition) === "portrait" ? 0.28 : 0.31)
  );
};

const values = (
  slots: GenericTemplateSlots,
): readonly [string, string, string] => [
  slots.item1 ?? slots.subtitle ?? slots.title,
  slots.item2 ?? slots.quote ?? slots.title,
  slots.item3 ?? slots.cta ?? slots.title,
];

const comparisonNodes = (
  input: TemplateInput,
  slots: GenericTemplateSlots,
): Node[] => {
  const safe = safeRect(input.composition);
  const top = contentTop(input);
  const portrait = layoutKind(input.composition) === "portrait";
  const gap = portrait ? 28 : 84;
  const cardWidth = portrait ? safe.width : (safe.width - gap) / 2;
  const cardHeight = portrait
    ? (safe.height * 0.54 - gap) / 2
    : safe.height * 0.48;
  const left: Rect = {
    x: safe.x,
    y: top,
    width: cardWidth,
    height: cardHeight,
  };
  const right: Rect = portrait
    ? { ...left, y: top + cardHeight + gap }
    : { ...left, x: safe.x + cardWidth + gap };
  const copy = values(slots);
  return [
    rectNode(input, "compare-left", "Comparison left", left, "surface", 24),
    rectNode(
      input,
      "compare-right",
      "Comparison right",
      right,
      "surface",
      24,
      "accent",
    ),
    textNode(
      input,
      "before",
      "Before label",
      "BEFORE",
      left.x + 28,
      left.y + 28,
      left.width - 56,
      32,
      { color: "textSecondary", family: "numeric", weight: 700 },
    ),
    textNode(
      input,
      "before-copy",
      "Before copy",
      copy[0],
      left.x + 28,
      left.y + 94,
      left.width - 56,
      portrait ? 40 : 36,
      { weight: 700, animationDelay: 4 },
    ),
    textNode(
      input,
      "after",
      "After label",
      "AFTER",
      right.x + 28,
      right.y + 28,
      right.width - 56,
      32,
      { color: "accent", family: "numeric", weight: 800 },
    ),
    textNode(
      input,
      "after-copy",
      "After copy",
      copy[1],
      right.x + 28,
      right.y + 94,
      right.width - 56,
      portrait ? 40 : 36,
      { weight: 700, animationDelay: 8 },
    ),
    textNode(
      input,
      "verdict",
      "Verdict",
      copy[2],
      right.x + 28,
      right.y + right.height - 94,
      right.width - 56,
      32,
      { color: "textSecondary", weight: 600 },
    ),
    textNode(
      input,
      "versus",
      "versus",
      "VS",
      portrait ? safe.x + safe.width - 76 : safe.x + cardWidth + 16,
      portrait ? right.y - 54 : top + 34,
      60,
      36,
      { color: "accent", family: "numeric", weight: 900, align: "center" },
    ),
  ];
};

const sequenceNodes = (
  input: TemplateInput,
  slots: GenericTemplateSlots,
  mode: "timeline" | "process",
): Node[] => {
  const safe = safeRect(input.composition);
  const top = contentTop(input);
  const portrait = layoutKind(input.composition) === "portrait";
  const copy = values(slots);
  const stepHeight = portrait ? safe.height * 0.16 : safe.height * 0.32;
  const stepWidth = portrait ? safe.width : (safe.width - 64) / 3;
  const nodes: Node[] = [];
  if (portrait)
    nodes.push(
      lineNode(
        input,
        `${mode}-line`,
        mode === "timeline" ? "connector" : "flow",
        safe.x + 28,
        top + 36,
        safe.x + 28,
        top + stepHeight * 3 + 32,
        6,
      ),
    );
  else
    nodes.push(
      lineNode(
        input,
        `${mode}-line`,
        mode === "timeline" ? "connector" : "flow",
        safe.x + 30,
        top + 40,
        safe.x + safe.width - 30,
        top + 40,
        6,
      ),
    );
  copy.forEach((item, index) => {
    const x = portrait ? safe.x : safe.x + index * (stepWidth + 32);
    const y = portrait ? top + index * (stepHeight + 20) : top;
    const number = String(index + 1).padStart(2, "0");
    nodes.push(
      rectNode(
        input,
        `${mode}-step-${number}`,
        `${mode} step ${number}`,
        { x, y, width: stepWidth, height: stepHeight },
        "surface",
        22,
        index === 1 ? "accent" : "surface",
      ),
      textNode(
        input,
        `${mode}-number-${number}`,
        `${mode} number ${number}`,
        number,
        x + 24,
        y + 24,
        stepWidth - 48,
        36,
        { color: "accent", family: "numeric", weight: 900 },
      ),
      textNode(
        input,
        `${mode}-copy-${number}`,
        `${mode} copy ${number}`,
        item,
        x + 24,
        y + 82,
        stepWidth - 48,
        portrait ? 38 : 32,
        { weight: 700, animationDelay: index * 5 + 3 },
      ),
    );
  });
  return nodes;
};

const quoteNodes = (
  input: TemplateInput,
  slots: GenericTemplateSlots,
): Node[] => {
  const safe = safeRect(input.composition);
  const top = contentTop(input);
  const quote = slots.quote ?? slots.subtitle ?? slots.title;
  return [
    rectNode(
      input,
      "quote-panel",
      "Quote panel",
      { x: safe.x, y: top, width: safe.width, height: safe.height * 0.49 },
      "surface",
      28,
    ),
    textNode(
      input,
      "quote-mark",
      "quote-mark",
      "“",
      safe.x + 34,
      top + 8,
      150,
      112,
      { color: "accent", family: "display", weight: 900 },
    ),
    textNode(
      input,
      "quote-copy",
      "Quote copy",
      quote,
      safe.x + 150,
      top + 58,
      safe.width - 210,
      layoutKind(input.composition) === "portrait" ? 48 : 42,
      { weight: 750, family: "display", animationDelay: 4 },
    ),
    textNode(
      input,
      "quote-author",
      "Quote author",
      slots.author ?? "SOURCE NOTE",
      safe.x + 150,
      top + safe.height * 0.36,
      safe.width - 210,
      32,
      { color: "textSecondary", family: "numeric", weight: 700 },
    ),
  ];
};

const iconPaths = [
  "M8 32 L24 48 L56 12 L64 20 L24 60 L0 36 Z",
  "M4 12 H60 V20 H4 Z M4 30 H48 V38 H4 Z M4 48 H36 V56 H4 Z",
  "M32 4 L60 20 V52 L32 68 L4 52 V20 Z M32 16 V56",
  "M8 56 L24 36 L36 46 L56 16 L64 24 L38 60 L25 50 L16 64 Z",
];

const iconNodes = (
  input: TemplateInput,
  slots: GenericTemplateSlots,
): Node[] => {
  const safe = safeRect(input.composition);
  const top = contentTop(input);
  const labels = [
    ...values(slots),
    slots.label ?? slots.subtitle ?? "Ready to publish",
  ];
  const portrait = layoutKind(input.composition) === "portrait";
  const gap = 24;
  const width = portrait ? (safe.width - gap) / 2 : (safe.width - gap * 3) / 4;
  const height = portrait ? safe.height * 0.22 : safe.height * 0.4;
  return labels.flatMap((label, index) => {
    const indexText = String(index);
    const itemNumber = String(index + 1);
    const x = safe.x + (portrait ? index % 2 : index) * (width + gap);
    const y = top + (portrait ? Math.floor(index / 2) : 0) * (height + gap);
    return [
      rectNode(
        input,
        `icon-card-${indexText}`,
        `Icon card ${itemNumber}`,
        { x, y, width, height },
        "surface",
        22,
      ),
      {
        id: `${input.sceneId}-icon-${indexText}`,
        name: `Icon ${itemNumber}`,
        type: "icon",
        props: {
          x: x + 24,
          y: y + 24,
          width: 64,
          height: 64,
          rotation: 0,
          opacity: 1,
          fill: brandColor("accent"),
          pathData: iconPaths[index] ?? iconPaths[0],
        },
        animations: [enter(index * 4)],
      },
      textNode(
        input,
        `icon-label-${indexText}`,
        "icon-label",
        label,
        x + 24,
        y + 112,
        width - 48,
        32,
        { weight: 700, animationDelay: index * 4 + 2 },
      ),
    ];
  });
};

const ctaNodes = (
  input: TemplateInput,
  slots: GenericTemplateSlots,
): Node[] => {
  const safe = safeRect(input.composition);
  const top = contentTop(input);
  const panelHeight = safe.height * 0.48;
  const buttonWidth = Math.min(safe.width * 0.62, 720);
  return [
    rectNode(
      input,
      "cta-panel",
      "CTA panel",
      { x: safe.x, y: top, width: safe.width, height: panelHeight },
      "surface",
      32,
      "accent",
    ),
    textNode(
      input,
      "cta-kicker",
      "CTA kicker",
      "YOUR NEXT FRAME",
      safe.x + 40,
      top + 38,
      safe.width - 80,
      32,
      { color: "accent", family: "numeric", weight: 800 },
    ),
    textNode(
      input,
      "cta-copy",
      "CTA copy",
      slots.subtitle ??
        slots.quote ??
        "Turn the idea into an editable visual story.",
      safe.x + 40,
      top + 104,
      safe.width - 80,
      layoutKind(input.composition) === "portrait" ? 42 : 38,
      { weight: 650, animationDelay: 4 },
    ),
    rectNode(
      input,
      "cta-button-bg",
      "cta-button",
      {
        x: safe.x + 40,
        y: top + panelHeight - 118,
        width: buttonWidth,
        height: 82,
      },
      "accent",
      41,
    ),
    textNode(
      input,
      "cta-button-copy",
      "CTA button copy",
      slots.cta ?? "START CREATING",
      safe.x + 72,
      top + panelHeight - 98,
      buttonWidth - 64,
      34,
      {
        color: "textPrimary",
        weight: 800,
        family: "display",
        animationDelay: 8,
      },
    ),
  ];
};

const chartNodes = (
  input: TemplateInput,
  slots: GenericTemplateSlots,
  type: "bar" | "line" | "donut",
): Node[] => {
  const safe = safeRect(input.composition);
  const top = contentTop(input);
  const labels = (slots.labels ?? "Start,Build,Scale")
    .split(",")
    .map((label) => label.trim());
  return [
    rectNode(
      input,
      "chart-panel",
      "Chart panel",
      { x: safe.x, y: top, width: safe.width, height: safe.height * 0.53 },
      "surface",
      28,
    ),
    {
      id: `${input.sceneId}-chart`,
      name: "Chart",
      type: "chart",
      props: {
        x: safe.x + 32,
        y: top + 32,
        rotation: 0,
        opacity: 1,
        width: safe.width * 0.68,
        height: safe.height * 0.42,
        chartType: type,
        labels,
        series: [
          {
            id: `${input.sceneId}-series-1`,
            label: slots.label ?? slots.title,
            values: slots.values ?? [28, 52, 84],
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
            { frame: 0, value: [0.94, 0.94] },
            { frame: 18, value: [1, 1], easing: "ease-out" },
          ],
        },
      ],
    },
    textNode(
      input,
      "chart-label",
      "Chart label",
      slots.label ?? "KEY SIGNAL",
      safe.x + safe.width * 0.74,
      top + 58,
      safe.width * 0.22,
      32,
      { color: "textSecondary", family: "numeric", weight: 700 },
    ),
    textNode(
      input,
      "chart-value",
      "Chart value",
      String(slots.value ?? Math.max(...(slots.values ?? [28, 52, 84]))),
      safe.x + safe.width * 0.74,
      top + 118,
      safe.width * 0.22,
      64,
      { color: "accent", family: "numeric", weight: 900, animationDelay: 6 },
    ),
  ];
};

export const buildTemplateNodes = (
  input: TemplateInput,
  slots: GenericTemplateSlots,
  config: VisualConfig,
): Node[] => {
  const body =
    config.variant === "comparison"
      ? comparisonNodes(input, slots)
      : config.variant === "timeline"
        ? sequenceNodes(input, slots, "timeline")
        : config.variant === "process"
          ? sequenceNodes(input, slots, "process")
          : config.variant === "quote"
            ? quoteNodes(input, slots)
            : config.variant === "icons"
              ? iconNodes(input, slots)
              : config.variant === "cta"
                ? ctaNodes(input, slots)
                : chartNodes(input, slots, config.chartType ?? "bar");
  return [...chrome(input, slots, config), ...body];
};
