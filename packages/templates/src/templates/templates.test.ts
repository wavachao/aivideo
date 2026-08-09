import {
  ProjectSchema,
  type BrandTokens,
  type Project,
} from "@scenesvg/schema";
import { describe, expect, it } from "vitest";

import {
  getTemplate,
  safeRect,
  templateIds,
  type TemplateInput,
} from "../index.js";

const brand: BrandTokens = {
  colors: {
    background: "#FFFFFFFF",
    surface: "#EEEEEEFF",
    textPrimary: "#111111FF",
    textSecondary: "#555555FF",
    accent: "#3366FFFF",
    positive: "#118833FF",
    warning: "#CC7700FF",
  },
  fonts: { display: "Inter", body: "Inter", numeric: "Inter" },
  radius: 12,
};

const sharedSlots = {
  title: "Clear visual story",
  subtitle: "Editable by design",
  quote: "Structure makes motion trustworthy",
  author: "SceneSVG",
  cta: "Start creating",
  item1: "Structure first",
  item2: "Keep layers editable",
  item3: "Export deterministically",
  label: "Weekly growth",
  value: 42,
  labels: "Q1,Q2,Q3",
  values: [24, 38, 52],
} as const;

const slotsByTemplate: Record<
  (typeof templateIds)[number],
  TemplateInput["slots"]
> = {
  "hook-title": {
    eyebrow: "NEW",
    title: "Build clear stories",
    subtitle: "Editable by design",
  },
  kpi: { label: "Weekly growth", value: 42, context: "Up 8% from last week" },
  "three-point-list": {
    title: "Three principles",
    item1: "Structure first",
    item2: "Make every layer editable",
    item3: "Export deterministically",
  },
  comparison: sharedSlots,
  timeline: sharedSlots,
  process: sharedSlots,
  quote: sharedSlots,
  "bar-chart": sharedSlots,
  "line-chart": sharedSlots,
  "donut-chart": sharedSlots,
  "icon-grid": sharedSlots,
  cta: sharedSlots,
};

const ratios = [
  { id: "portrait", width: 1080, height: 1920 },
  { id: "landscape", width: 1920, height: 1080 },
  { id: "square", width: 1080, height: 1080 },
] as const;

describe("foundation scene templates", () => {
  it.each(
    templateIds.flatMap((templateId) =>
      ratios.map((ratio) => ({ templateId, ...ratio })),
    ),
  )(
    "creates a valid $templateId scene for $id",
    ({ templateId, width, height, id }) => {
      const scene = getTemplate(templateId).create({
        sceneId: `scene-${templateId}-${id}`,
        composition: { width, height },
        slots: slotsByTemplate[templateId],
        brand,
      });
      const project: Project = {
        schemaVersion: 1,
        id: `project-${templateId}-${id}`,
        title: "Synthetic template validation",
        revision: 0,
        fps: 30,
        brand,
        compositions: [
          { id: `composition-${id}`, width, height, sceneIds: [scene.id] },
        ],
        scenes: [scene],
        assets: [],
        sourceFacts: [],
      };
      expect(ProjectSchema.parse(project)).toEqual(project);
      expect(scene.templateId).toBe(templateId);
      expect(scene.nodes.some(({ animations }) => animations.length > 0)).toBe(
        true,
      );
      expect(JSON.stringify(scene)).toMatch(/brand\.colors\./);
      const textNodes = scene.nodes.filter(
        (
          node,
        ): node is Extract<(typeof scene.nodes)[number], { type: "text" }> =>
          node.type === "text",
      );
      expect(textNodes.every((node) => node.props.fontSize >= 32)).toBe(true);
      const safe = safeRect({ width, height });
      const contentNodes = scene.nodes.filter(
        ({ name }) => name !== "Background",
      );
      expect(
        contentNodes.every((node) => {
          const nodeWidth =
            "width" in node.props
              ? node.props.width
              : "maxWidth" in node.props
                ? node.props.maxWidth
                : 0;
          const nodeHeight = "height" in node.props ? node.props.height : 0;
          const tolerance = 0.000_001;
          return (
            node.props.x >= safe.x &&
            node.props.y >= safe.y &&
            node.props.x + nodeWidth <= safe.x + safe.width + tolerance &&
            node.props.y + nodeHeight <= safe.y + safe.height + tolerance
          );
        }),
      ).toBe(true);
    },
  );

  it("uses independent portrait, landscape and square placement", () => {
    const template = getTemplate("three-point-list");
    const placements = ratios.map(({ width, height }) =>
      template
        .create({
          sceneId: ["scene", width, height].join("-"),
          composition: { width, height },
          slots: slotsByTemplate["three-point-list"],
          brand,
        })
        .nodes.filter(({ name }) => name?.startsWith("Card"))
        .map(({ props }) => [props.x, props.y]),
    );
    expect(new Set(placements.map((value) => JSON.stringify(value))).size).toBe(
      3,
    );
  });
});
