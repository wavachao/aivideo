import { describe, expect, it } from "vitest";

import {
  parseProject,
  ProjectSchema,
  SceneSvgValidationError,
} from "./index.js";

const minimalProject = () => ({
  schemaVersion: 1,
  id: "project-1",
  title: "Schema fixture",
  revision: 1,
  fps: 30,
  brand: {
    colors: {
      background: "#FFFFFFFF",
      surface: "#F4F4F4FF",
      textPrimary: "#111111FF",
      textSecondary: "#555555FF",
      accent: "#3366FFFF",
      positive: "#118833FF",
      warning: "#CC7700FF",
    },
    fonts: { display: "Inter", body: "Inter", numeric: "Inter" },
    radius: 16,
  },
  compositions: [
    {
      id: "composition-portrait",
      width: 1080,
      height: 1920,
      sceneIds: ["scene-1"],
    },
  ],
  scenes: [
    {
      id: "scene-1",
      purpose: "Hook",
      templateId: "hook-title",
      durationFrames: 90,
      nodes: [
        {
          id: "rect-1",
          type: "rect",
          props: {
            x: 100,
            y: 100,
            width: 400,
            height: 240,
            rotation: 0,
            opacity: 1,
            fill: "#3366FFFF",
            stroke: "#000000FF",
            strokeWidth: 0,
          },
          animations: [],
        },
      ],
    },
  ],
  assets: [],
  sourceFacts: [],
});

const firstScene = (input: ReturnType<typeof minimalProject>) => {
  const scene = input.scenes.at(0);
  if (scene === undefined) {
    throw new Error("Project fixture requires a scene.");
  }
  return scene;
};

const firstNode = (input: ReturnType<typeof minimalProject>) => {
  const node = firstScene(input).nodes.at(0);
  if (node === undefined) {
    throw new Error("Project fixture requires a node.");
  }
  return node;
};

describe("ProjectSchema", () => {
  it("parses a valid minimal project and returns a clone", () => {
    const input = minimalProject();
    const parsed = parseProject(input);

    expect(parsed).toEqual(input);
    expect(parsed).not.toBe(input);
    expect(ProjectSchema.safeParse(parsed).success).toBe(true);
  });

  it("rejects IDs that are duplicated anywhere in the project", () => {
    const input = minimalProject();
    firstNode(input).id = "scene-1";

    expect(() => parseProject(input)).toThrow(SceneSvgValidationError);
  });

  it.each([24, 25, 30])("accepts the supported fps value %s", (fps) => {
    const input = minimalProject();
    input.fps = fps;
    expect(parseProject(input).fps).toBe(fps);
  });

  it.each([0, 23, 29, 60])("rejects unsupported fps value %s", (fps) => {
    const input = minimalProject();
    input.fps = fps;
    expect(() => parseProject(input)).toThrow(/VALIDATION_FAILED/);
  });

  it.each([-1, 1.5])(
    "rejects non-integer or negative frame values",
    (durationFrames) => {
      const input = minimalProject();
      firstScene(input).durationFrames = durationFrames;
      expect(() => parseProject(input)).toThrow(/VALIDATION_FAILED/);
    },
  );

  it("rejects unknown node discriminators", () => {
    const input = minimalProject();
    firstNode(input).type = "video";
    expect(() => parseProject(input)).toThrow(/VALIDATION_FAILED/);
  });

  it.each(["#FFFFFF", "#GGGGGGFF", "rgba(0,0,0,1)"])(
    "rejects a non-RGBA-hex color %s",
    (fill) => {
      const input = minimalProject();
      firstNode(input).props.fill = fill;
      expect(() => parseProject(input)).toThrow(/VALIDATION_FAILED/);
    },
  );

  it("accepts declared brand color token references", () => {
    const input = minimalProject();
    firstNode(input).props.fill = "brand.colors.accent";
    expect(parseProject(input).scenes[0]?.nodes[0]?.props).toMatchObject({
      fill: "brand.colors.accent",
    });
  });

  it("validates frame-based audio, captions, and composition overrides", () => {
    const input = {
      ...minimalProject(),
      audioTracks: [
        {
          id: "audio-1",
          fileName: "voice.mp3",
          mediaType: "audio/mpeg",
          byteLength: 42,
          startFrame: 0,
          durationFrames: 60,
          sceneId: "scene-1",
          volume: 1,
        },
      ],
      captions: [
        {
          id: "caption-1",
          sceneId: "scene-1",
          startFrame: 0,
          endFrame: 30,
          text: "Synthetic caption",
        },
      ],
      layoutOverrides: [
        {
          compositionId: "composition-portrait",
          nodeId: "rect-1",
          props: { x: 120, y: 140, width: 360, height: 220 },
        },
      ],
    };
    expect(ProjectSchema.safeParse(input).success).toBe(true);
    expect(
      ProjectSchema.safeParse({
        ...input,
        captions: [{ ...input.captions[0], endFrame: 0 }],
      }).success,
    ).toBe(false);
  });

  it("rejects references to an asset that is not in the project", () => {
    const input = minimalProject();
    (firstScene(input) as { nodes: unknown[] }).nodes = [
      {
        id: "image-1",
        type: "image",
        props: {
          assetId: "missing-asset",
          x: 0,
          y: 0,
          width: 100,
          height: 100,
          rotation: 0,
          opacity: 1,
        },
        animations: [],
      },
    ];

    expect(() => parseProject(input)).toThrow(/VALIDATION_FAILED/);
  });
});
