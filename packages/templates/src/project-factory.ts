import {
  ProjectSchema,
  type BrandTokens,
  type Project,
} from "@scenesvg/schema";

import { getTemplate } from "./registry.js";

export type CompositionRatio = "9:16" | "16:9" | "1:1";
export type NarrationMode = "none" | "voiceover" | "presenter";
export type VisualStyle = "editorial" | "minimal" | "bold";
export type BrandPreset = "midnight" | "paper" | "cobalt";

export interface NewProjectInput {
  readonly script: string;
  readonly useCase: string;
  readonly ratio: CompositionRatio;
  readonly durationSeconds: number;
  readonly narrationMode: NarrationMode;
  readonly style: VisualStyle;
  readonly brandPreset: BrandPreset;
}

const dimensionsByRatio: Record<
  CompositionRatio,
  { readonly width: number; readonly height: number }
> = {
  "9:16": { width: 1080, height: 1920 },
  "16:9": { width: 1920, height: 1080 },
  "1:1": { width: 1080, height: 1080 },
};

const brands: Record<BrandPreset, BrandTokens> = {
  midnight: {
    colors: {
      background: "#090D18FF",
      surface: "#121A2BFF",
      textPrimary: "#F4F7FFFF",
      textSecondary: "#A8B3C7FF",
      accent: "#7C5CFFFF",
      positive: "#31D0AAFF",
      warning: "#FFB84DFF",
    },
    fonts: { display: "Inter", body: "Inter", numeric: "IBM Plex Mono" },
    radius: 24,
  },
  paper: {
    colors: {
      background: "#F5F0E8FF",
      surface: "#FFFFFFFF",
      textPrimary: "#171410FF",
      textSecondary: "#625B50FF",
      accent: "#DB4B2CFF",
      positive: "#177D64FF",
      warning: "#A95F00FF",
    },
    fonts: { display: "Georgia", body: "Inter", numeric: "IBM Plex Mono" },
    radius: 12,
  },
  cobalt: {
    colors: {
      background: "#071B3BFF",
      surface: "#0E2B59FF",
      textPrimary: "#F3F8FFFF",
      textSecondary: "#A9C8F5FF",
      accent: "#2ED3FFFF",
      positive: "#4CE0A7FF",
      warning: "#FFD166FF",
    },
    fonts: { display: "Inter", body: "Inter", numeric: "IBM Plex Mono" },
    radius: 18,
  },
};

const stableHash = (value: string): number => {
  let hash = 2_166_136_261;
  for (const character of value) {
    hash ^= character.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 16_777_619);
  }
  return hash >>> 0;
};

const projectTitle = (script: string): string => {
  const firstThought =
    script
      .trim()
      .split(/[。！？\n]/u)[0]
      ?.trim() ?? "";
  return firstThought.slice(0, 48) || "未命名项目";
};

const ratioOrder = (
  selected: CompositionRatio,
): readonly CompositionRatio[] => [
  selected,
  ...(["9:16", "16:9", "1:1"] as const).filter((ratio) => ratio !== selected),
];

const overrideProps = (node: Project["scenes"][number]["nodes"][number]) => ({
  x: node.props.x,
  y: node.props.y,
  ...(node.type === "text"
    ? { maxWidth: node.props.maxWidth, fontSize: node.props.fontSize }
    : {}),
  ...(node.type === "rect" ||
  node.type === "image" ||
  node.type === "icon" ||
  node.type === "chart"
    ? { width: node.props.width, height: node.props.height }
    : {}),
});

export const createTemplateProject = (input: NewProjectInput): Project => {
  if (input.script.trim().length === 0) {
    throw new Error("PROJECT_SCRIPT_EMPTY");
  }
  const title = projectTitle(input.script);
  const seed = stableHash(JSON.stringify(input));
  const projectId = `project-${seed.toString(36)}`;
  const sceneId = `${projectId}-hook`;
  const composition = dimensionsByRatio[input.ratio];
  const brand = brands[input.brandPreset];
  const generatedScene = getTemplate("hook-title").create({
    sceneId,
    composition,
    brand,
    slots: {
      eyebrow: input.useCase,
      title,
      subtitle:
        input.narrationMode === "none"
          ? "为每一帧建立清晰、可编辑的视觉叙事。"
          : "画面与旁白从同一份结构化故事开始。",
    },
  });
  const ratios = ratioOrder(input.ratio);
  const compositions = ratios.map((ratio) => ({
    id: `${projectId}-composition-${ratio.replace(":", "x")}`,
    ...dimensionsByRatio[ratio],
    sceneIds: [sceneId],
  }));
  const layoutOverrides = ratios.slice(1).flatMap((ratio, ratioIndex) => {
    const target = getTemplate("hook-title").create({
      sceneId: `${sceneId}-layout-${String(ratioIndex + 1)}`,
      composition: dimensionsByRatio[ratio],
      brand,
      slots: {
        eyebrow: input.useCase,
        title,
        subtitle:
          input.narrationMode === "none"
            ? "为每一帧建立清晰、可编辑的视觉叙事。"
            : "画面与旁白从同一份结构化故事开始。",
      },
    });
    return generatedScene.nodes.flatMap((node) => {
      const targetNode = target.nodes.find(({ name }) => name === node.name);
      return targetNode === undefined
        ? []
        : [
            {
              compositionId: compositions[ratioIndex + 1]?.id,
              nodeId: node.id,
              props: overrideProps(targetNode),
            },
          ];
    });
  });

  return ProjectSchema.parse({
    schemaVersion: 1,
    id: projectId,
    title,
    revision: 0,
    fps: 30,
    brand,
    compositions,
    scenes: [{ ...generatedScene, durationFrames: input.durationSeconds * 30 }],
    assets: [],
    sourceFacts: [
      {
        id: `${projectId}-source-script`,
        text: input.script,
        needsVerification: false,
      },
    ],
    audioTracks: [],
    captions: [],
    layoutOverrides,
    seed,
  });
};
