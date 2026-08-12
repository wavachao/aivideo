import {
  ProjectSchema,
  type BrandTokens,
  type Project,
} from "@scenesvg/schema";
import { describe, expect, it } from "vitest";

import { getTemplate, safeRect, templateIds } from "../index.js";

const brand: BrandTokens = {
  colors: {
    background: "#080C18FF",
    surface: "#172033FF",
    textPrimary: "#FFFFFFFF",
    textSecondary: "#AAB5CAFF",
    accent: "#7C5CFFFF",
    positive: "#22CC99FF",
    warning: "#FFAA44FF",
  },
  fonts: { display: "Inter", body: "Inter", numeric: "IBM Plex Mono" },
  radius: 16,
};
const ratios = [
  { width: 1080, height: 1920 },
  { width: 1920, height: 1080 },
  { width: 1080, height: 1080 },
] as const;
const content = [
  "清晰的短标题",
  "A long English title that remains editable and reports overflow explicitly when it cannot fit safely",
] as const;
const sharedSlots = (title: string) => ({
  title,
  subtitle: title,
  quote: title,
  author: "SceneSVG",
  cta: "开始创作",
  item1: title,
  item2: title,
  item3: title,
  label: title,
  value: 42,
  labels: "一,二,三",
  values: [12, 24, 36],
});

const slots = (templateId: (typeof templateIds)[number], title: string) => {
  if (templateId === "hook-title")
    return { eyebrow: "NEW", title, subtitle: title };
  if (templateId === "kpi") return { label: title, value: 42, context: title };
  if (templateId === "three-point-list")
    return { title, item1: title, item2: title, item3: title };
  return sharedSlots(title);
};

describe("all MVP templates", () => {
  it("covers 12 templates across ratios and multilingual content", () => {
    expect(templateIds).toHaveLength(12);
    for (const templateId of templateIds)
      for (const ratio of ratios)
        for (const title of content) {
          const scene = getTemplate(templateId).create({
            sceneId: `scene-${templateId}-${String(ratio.width)}-${String(title.length)}`,
            composition: ratio,
            slots: slots(templateId, title),
            brand,
          });
          const project: Project = {
            schemaVersion: 1,
            id: `project-${templateId}-${String(ratio.width)}-${String(title.length)}`,
            title,
            revision: 0,
            fps: 30,
            brand,
            compositions: [
              {
                id: `composition-${templateId}-${String(ratio.width)}-${String(title.length)}`,
                ...ratio,
                sceneIds: [scene.id],
              },
            ],
            scenes: [scene],
            assets: [],
            sourceFacts: [],
          };
          expect(ProjectSchema.safeParse(project).success).toBe(true);
          const safe = safeRect(ratio);
          expect(
            scene.nodes
              .filter(({ name }) => name !== "Background")
              .every(({ props }) => props.x >= safe.x && props.y >= safe.y),
          ).toBe(true);
          expect(
            scene.nodes
              .filter((node) => node.type === "text")
              .every((node) => node.props.fontSize >= 32),
          ).toBe(true);
        }
  });

  it("keeps chart source data semantic", () => {
    for (const id of ["bar-chart", "line-chart", "donut-chart"]) {
      const scene = getTemplate(id).create({
        sceneId: `scene-${id}`,
        composition: ratios[2],
        slots: slots(id as (typeof templateIds)[number], "趋势"),
        brand,
      });
      expect(
        scene.nodes.some(
          (node) =>
            node.type === "chart" &&
            (node.props.series[0]?.values.length ?? 0) > 0,
        ),
      ).toBe(true);
    }
  });

  it("reflows comparison panels vertically in portrait compositions", () => {
    const portrait = getTemplate("comparison").create({
      sceneId: "scene-comparison-portrait",
      composition: ratios[0],
      slots: sharedSlots("Portrait comparison"),
      brand,
    });
    const landscape = getTemplate("comparison").create({
      sceneId: "scene-comparison-landscape",
      composition: ratios[1],
      slots: sharedSlots("Landscape comparison"),
      brand,
    });
    const portraitCards = portrait.nodes.filter(
      (node) =>
        node.type === "rect" && node.name?.startsWith("Comparison") === true,
    );
    const landscapeCards = landscape.nodes.filter(
      (node) =>
        node.type === "rect" && node.name?.startsWith("Comparison") === true,
    );

    expect(new Set(portraitCards.map(({ props }) => props.x)).size).toBe(1);
    expect(new Set(portraitCards.map(({ props }) => props.y)).size).toBe(2);
    expect(new Set(landscapeCards.map(({ props }) => props.x)).size).toBe(2);
    expect(new Set(landscapeCards.map(({ props }) => props.y)).size).toBe(1);
  });

  it("provides safe deterministic defaults for optional generic slots", () => {
    for (const id of ["comparison", "quote", "bar-chart"] as const) {
      const scene = getTemplate(id).create({
        sceneId: `scene-default-${id}`,
        composition: ratios[0],
        slots: { title: "Defaults" },
        brand,
      });
      expect(scene.nodes.length).toBeGreaterThan(2);
    }
  });

  it("keeps the title visible on frame zero instead of opening on an empty canvas", () => {
    for (const templateId of templateIds) {
      const scene = getTemplate(templateId).create({
        sceneId: `scene-visible-${templateId}`,
        composition: ratios[1],
        slots: slots(templateId, "A visible opening statement"),
        brand,
      });
      const essentialText = scene.nodes.find(({ type }) => type === "text");
      expect(essentialText?.type).toBe("text");
      const opacityTrack = essentialText?.animations.find(
        ({ property }) => property === "opacity",
      );
      const opacityAtFrameZero =
        opacityTrack?.property === "opacity"
          ? opacityTrack.keyframes.find(({ frame }) => frame === 0)?.value
          : undefined;
      expect(
        opacityAtFrameZero === undefined || opacityAtFrameZero >= 0.7,
        templateId,
      ).toBe(true);
    }
  });

  it("uses compact landscape list cards instead of mostly empty panels", () => {
    const scene = getTemplate("three-point-list").create({
      sceneId: "scene-compact-list",
      composition: ratios[1],
      slots: slots("three-point-list", "Compact editorial cards"),
      brand,
    });
    const safe = safeRect(ratios[1]);
    const cards = scene.nodes.filter(
      (node) => node.type === "rect" && node.name?.startsWith("Card") === true,
    );
    expect(cards).toHaveLength(3);
    expect(
      cards.every(
        (card) =>
          card.type === "rect" && card.props.height <= safe.height * 0.46,
      ),
    ).toBe(true);
  });

  it("gives narrative templates distinct, content-rich visual structures", () => {
    const expected = {
      comparison: { minimumText: 6, marker: "versus" },
      timeline: { minimumText: 7, marker: "connector" },
      process: { minimumText: 7, marker: "flow" },
      quote: { minimumText: 4, marker: "quote-mark" },
      "icon-grid": { minimumText: 6, marker: "icon-label" },
      cta: { minimumText: 4, marker: "cta-button" },
    } as const;
    for (const [templateId, quality] of Object.entries(expected)) {
      const scene = getTemplate(templateId).create({
        sceneId: `scene-rich-${templateId}`,
        composition: ratios[1],
        slots: sharedSlots("Professional visual storytelling"),
        brand,
      });
      expect(
        scene.nodes.filter(({ type }) => type === "text").length,
      ).toBeGreaterThanOrEqual(quality.minimumText);
      expect(scene.nodes.some(({ name }) => name === quality.marker)).toBe(
        true,
      );
      expect(JSON.stringify(scene)).not.toMatch(/步骤\s*\d/u);
    }
  });

  it("fits a long three-point-list title inside its reserved portrait region", () => {
    const title =
      "Long text boundary with deterministic wrapping and explicit overflow checks for every approved release frame";
    const scene = getTemplate("three-point-list").create({
      sceneId: "scene-long-three-point-list",
      composition: ratios[0],
      slots: {
        title,
        item1: "First",
        item2: "Second",
        item3: "Third",
      },
      brand,
    });
    const node = scene.nodes.find(({ name }) => name === "Title");
    expect(node?.type).toBe("text");
    if (node?.type !== "text") return;
    const charactersPerLine = Math.floor(
      node.props.maxWidth / (node.props.fontSize * 0.56),
    );
    const lines = Math.ceil(title.length / charactersPerLine);
    expect(node.props.fontSize).toBeLessThan(64);
    expect(
      lines * node.props.fontSize * node.props.lineHeight,
    ).toBeLessThanOrEqual(220);
  });
});
