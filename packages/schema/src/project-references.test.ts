import { describe, expect, it } from "vitest";

import { parseProject, ProjectSchema } from "./index.js";

const rect = (id = "rect-1") => ({
  id,
  type: "rect",
  props: {
    x: 10,
    y: 20,
    width: 100,
    height: 80,
    rotation: 0,
    opacity: 1,
    fill: "#3366FFFF",
    stroke: "#000000FF",
    strokeWidth: 0,
  },
  animations: [],
});

const project = () => ({
  schemaVersion: 1,
  id: "project-refs",
  title: "Reference fixture",
  revision: 0,
  fps: 30,
  brand: {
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
  },
  compositions: [
    { id: "composition-1", width: 1080, height: 1920, sceneIds: ["scene-1"] },
  ],
  scenes: [
    {
      id: "scene-1",
      purpose: "Hook",
      templateId: "hook-title",
      durationFrames: 90,
      nodes: [rect()],
    },
  ],
  assets: [
    {
      id: "asset-1",
      kind: "image",
      mediaType: "image/png",
      sha256: "a".repeat(64),
      byteLength: 128,
    },
  ],
  sourceFacts: [
    { id: "fact-1", text: "A synthetic fact.", needsVerification: false },
  ],
});

const firstScene = (input: ReturnType<typeof project>) => {
  const scene = input.scenes.at(0);
  if (scene === undefined) {
    throw new Error("Reference fixture requires a scene.");
  }
  return scene;
};

const firstNode = (input: ReturnType<typeof project>) => {
  const node = firstScene(input).nodes.at(0);
  if (node === undefined) {
    throw new Error("Reference fixture requires a node.");
  }
  return node;
};

const setNodes = (
  input: ReturnType<typeof project>,
  nodes: readonly unknown[],
) => {
  (firstScene(input) as { nodes: readonly unknown[] }).nodes = nodes;
};

describe("ProjectSchema references", () => {
  it("rejects an unknown scene reference", () => {
    const input = project();
    const composition = input.compositions.at(0);
    if (composition === undefined) {
      throw new Error("Reference fixture requires a composition.");
    }
    composition.sceneIds = ["scene-missing"];
    expect(ProjectSchema.safeParse(input).success).toBe(false);
  });

  it("accepts and rejects source-fact references deterministically", () => {
    const valid = project();
    (
      firstNode(valid) as ReturnType<typeof rect> & { sourceFactIds: string[] }
    ).sourceFactIds = ["fact-1"];
    expect(ProjectSchema.safeParse(valid).success).toBe(true);

    const invalid = structuredClone(valid);
    (
      firstNode(invalid) as ReturnType<typeof rect> & {
        sourceFactIds: string[];
      }
    ).sourceFactIds = ["fact-missing"];
    expect(ProjectSchema.safeParse(invalid).success).toBe(false);
  });

  it("accepts controlled image and icon assets and rejects unknown assets", () => {
    const input = project();
    const image = {
      id: "image-1",
      type: "image",
      props: {
        assetId: "asset-1",
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        rotation: 0,
        opacity: 1,
      },
      animations: [],
    };
    const icon = {
      id: "icon-1",
      type: "icon",
      props: {
        assetId: "asset-1",
        x: 0,
        y: 0,
        width: 24,
        height: 24,
        rotation: 0,
        opacity: 1,
        fill: "#3366FFFF",
      },
      animations: [],
    };
    setNodes(input, [image, icon]);
    expect(ProjectSchema.safeParse(input).success).toBe(true);

    image.props.assetId = "asset-missing";
    icon.props.assetId = "asset-missing";
    expect(ProjectSchema.safeParse(input).success).toBe(false);
  });

  it("requires icons to have controlled asset data or local path data", () => {
    const input = project();
    const icon = {
      id: "icon-1",
      type: "icon",
      props: {
        x: 0,
        y: 0,
        width: 24,
        height: 24,
        rotation: 0,
        opacity: 1,
        fill: "#3366FFFF",
      },
      animations: [],
    };
    setNodes(input, [icon]);
    expect(ProjectSchema.safeParse(input).success).toBe(false);

    (icon.props as typeof icon.props & { pathData: string }).pathData =
      "M0 0L10 10";
    expect(ProjectSchema.safeParse(input).success).toBe(true);
  });

  it("validates group children including self, missing, and valid references", () => {
    const input = project();
    const group = {
      id: "group-1",
      type: "group",
      props: {
        x: 0,
        y: 0,
        rotation: 0,
        opacity: 1,
        scaleX: 1,
        scaleY: 1,
        childIds: ["rect-1"],
      },
      animations: [],
    };
    setNodes(input, [rect(), group]);
    expect(ProjectSchema.safeParse(input).success).toBe(true);

    group.props.childIds = ["group-1"];
    expect(ProjectSchema.safeParse(input).success).toBe(false);
    group.props.childIds = ["rect-missing"];
    expect(ProjectSchema.safeParse(input).success).toBe(false);
  });

  it("validates mask content and mask-node references", () => {
    const input = project();
    const maskShape = rect("mask-shape");
    const mask = {
      id: "mask-1",
      type: "mask",
      props: {
        x: 0,
        y: 0,
        rotation: 0,
        opacity: 1,
        contentNodeId: "rect-1",
        maskNodeId: "mask-shape",
      },
      animations: [],
    };
    setNodes(input, [rect(), maskShape, mask]);
    expect(ProjectSchema.safeParse(input).success).toBe(true);

    mask.props.contentNodeId = "mask-1";
    expect(ProjectSchema.safeParse(input).success).toBe(false);
    mask.props.contentNodeId = "rect-missing";
    expect(ProjectSchema.safeParse(input).success).toBe(false);
  });

  it("rejects duplicate animation-track and chart-series IDs globally", () => {
    const input = project();
    const animated = rect();
    (animated as unknown as { animations: unknown[] }).animations = [
      {
        id: "duplicate-id",
        property: "opacity",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 10, value: 1 },
        ],
      },
    ];
    const chart = {
      id: "chart-1",
      type: "chart",
      props: {
        x: 0,
        y: 0,
        width: 400,
        height: 300,
        rotation: 0,
        opacity: 1,
        chartType: "bar",
        labels: ["A"],
        series: [
          {
            id: "duplicate-id",
            label: "Series",
            values: [1],
            color: "#3366FFFF",
          },
        ],
        showLegend: true,
      },
      animations: [],
    };
    setNodes(input, [animated, chart]);
    expect(ProjectSchema.safeParse(input).success).toBe(false);
  });

  it("returns fully cloned nested values from parseProject", () => {
    const input = project();
    const parsed = parseProject(input);
    expect(parsed.assets).not.toBe(input.assets);
    expect(parsed.brand).not.toBe(input.brand);
  });
});
