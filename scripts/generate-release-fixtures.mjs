import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import { ProjectSchema } from "../packages/schema/dist/index.js";
import { createMinimalProject } from "../packages/test-fixtures/dist/index.js";
import { getTemplate, templateIds } from "../packages/templates/dist/index.js";
import { format } from "prettier";

const outputDirectory = resolve("tests/e2e/fixtures");
const cases = [
  {
    name: "01-zh-portrait",
    title: "中文信息动态图",
    width: 1080,
    height: 1920,
    templates: ["hook-title", "kpi"],
  },
  {
    name: "02-en-landscape",
    title: "English product story",
    width: 1920,
    height: 1080,
    templates: ["comparison"],
  },
  {
    name: "03-long-text",
    title:
      "Long text boundary with deterministic wrapping and explicit overflow checks for every approved release frame",
    width: 1080,
    height: 1920,
    templates: ["three-point-list"],
  },
  {
    name: "04-square-metric",
    title: "Square metric call to action",
    width: 1080,
    height: 1080,
    templates: ["cta"],
  },
  {
    name: "05-chart",
    title: "Semantic chart narrative",
    width: 1920,
    height: 1080,
    templates: ["bar-chart", "line-chart", "donut-chart"],
  },
  {
    name: "06-svg-asset",
    title: "Sanitized SVG asset",
    width: 1080,
    height: 1920,
    templates: ["icon-grid"],
  },
  {
    name: "07-audio-captions",
    title: "Audio and captions",
    width: 1080,
    height: 1920,
    templates: ["timeline"],
  },
  {
    name: "08-reduced-motion",
    title: "Reduced motion preview",
    width: 1080,
    height: 1080,
    templates: ["quote"],
  },
  {
    name: "09-twenty-scenes",
    title: "Twenty scene soft limit",
    width: 1920,
    height: 1080,
    templates: ["process"],
    sceneCount: 20,
  },
  {
    name: "10-bilingual",
    title: "中英 Bilingual release story",
    width: 1080,
    height: 1920,
    templates: ["hook-title", "comparison"],
  },
];

const slotsFor = (templateId, title) => {
  if (templateId === "hook-title")
    return { eyebrow: "RELEASE", title, subtitle: `${title} / 可编辑` };
  if (templateId === "kpi")
    return { label: title, value: 42, context: "Measured result" };
  if (templateId === "three-point-list")
    return {
      title,
      item1: "第一项 / First",
      item2: "第二项 / Second",
      item3: "第三项 / Third",
    };
  return {
    title,
    subtitle: `${title} subtitle`,
    quote: `${title} — approved release fixture`,
    author: "SceneSVG",
    cta: "开始创作 / Create",
    item1: "Discover",
    item2: "Design",
    item3: "Deliver",
    label: "Release series",
    value: 42,
    labels: "一,二,三",
    values: [12, 24, 36],
  };
};

const createScenes = (entry, index, brand) => {
  const count = entry.sceneCount ?? entry.templates.length;
  return Array.from({ length: count }, (_, sceneIndex) => {
    const templateId = entry.templates[sceneIndex % entry.templates.length];
    const sceneId = `fixture-${String(index + 1)}-scene-${String(sceneIndex + 1)}`;
    const scene = getTemplate(templateId).create({
      sceneId,
      composition: { width: entry.width, height: entry.height },
      slots: slotsFor(templateId, entry.title),
      brand,
    });
    return entry.name === "08-reduced-motion"
      ? {
          ...scene,
          nodes: scene.nodes.map((node) => ({ ...node, animations: [] })),
        }
      : scene;
  });
};

const appendSvgAssetNode = (entry, scenes) => {
  if (entry.name !== "06-svg-asset") return;
  const scene = scenes[0];
  scene.nodes.push({
    id: "fixture-svg-icon",
    name: "Sanitized SVG icon",
    type: "icon",
    props: {
      x: 432,
      y: 1320,
      width: 216,
      height: 216,
      rotation: 0,
      opacity: 1,
      fill: "brand.colors.accent",
      assetId: "fixture-svg-asset",
      pathData: "M8 8 H208 V208 H8 Z M54 108 H162",
    },
    animations: [],
  });
};

const assetsFor = (entry) => [
  ...(entry.name === "06-svg-asset"
    ? [
        {
          id: "fixture-svg-asset",
          kind: "svg",
          mediaType: "image/svg+xml",
          sha256: "0".repeat(64),
          byteLength: 128,
        },
      ]
    : []),
  ...(entry.name === "07-audio-captions"
    ? [
        {
          id: "fixture-audio-asset",
          kind: "audio",
          mediaType: "audio/wav",
          sha256: "1".repeat(64),
          byteLength: 288078,
        },
      ]
    : []),
];

const mediaFor = (entry, scenes) =>
  entry.name === "07-audio-captions"
    ? {
        audioTracks: [
          {
            id: "fixture-audio",
            assetId: "fixture-audio-asset",
            fileName: "synthetic-tone.wav",
            mediaType: "audio/wav",
            byteLength: 288078,
            startFrame: 0,
            durationFrames: 50,
            volume: 0.8,
          },
        ],
        captions: [
          {
            id: "fixture-caption",
            sceneId: scenes[0].id,
            startFrame: 0,
            endFrame: 15,
            text: "Synthetic caption",
          },
        ],
      }
    : {};

const sourceFactsFor = (entry) =>
  entry.name === "08-reduced-motion"
    ? [
        {
          id: "fixture-reduced-motion-fact",
          text: "Reduced-motion mode removes all fixture animation tracks.",
          needsVerification: false,
        },
      ]
    : [];

const projectFor = (entry, index) => {
  const base = createMinimalProject();
  const scenes = createScenes(entry, index, base.brand);
  appendSvgAssetNode(entry, scenes);
  return ProjectSchema.parse({
    ...base,
    id: `release-${entry.name}`,
    title: entry.title,
    seed: index + 100,
    compositions: [
      {
        id: `composition-${String(index + 1)}`,
        width: entry.width,
        height: entry.height,
        sceneIds: scenes.map(({ id }) => id),
      },
    ],
    scenes,
    assets: assetsFor(entry),
    sourceFacts: sourceFactsFor(entry),
    ...mediaFor(entry, scenes),
  });
};

const projects = cases.map(projectFor);
const coveredTemplates = new Set(
  projects.flatMap((project) =>
    project.scenes.map(({ templateId }) => templateId),
  ),
);
if (templateIds.some((templateId) => !coveredTemplates.has(templateId)))
  throw new Error("RELEASE_FIXTURE_TEMPLATE_COVERAGE_INCOMPLETE");

await mkdir(outputDirectory, { recursive: true });
await Promise.all(
  projects.map(async (project, index) => {
    const entry = cases[index];
    const serialized = await format(JSON.stringify(project), {
      parser: "json",
    });
    await writeFile(resolve(outputDirectory, `${entry.name}.json`), serialized);
  }),
);
