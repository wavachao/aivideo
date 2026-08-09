import { AnimationTrackSchema, type AnimationTrack } from "@scenesvg/schema";

export const animationPresetIds = [
  "fade",
  "slide",
  "pop",
  "scale",
  "wipe",
  "draw",
  "count-up",
  "stagger",
  "pulse",
  "emphasis",
  "follow-path",
] as const;

export type AnimationPresetId = (typeof animationPresetIds)[number];

interface PresetNode {
  readonly id: string;
  readonly x: number;
  readonly y: number;
}

export interface NodePresetTracks {
  readonly nodeId: string;
  readonly tracks: readonly AnimationTrack[];
}

const scalarTrack = (
  id: string,
  preset: AnimationPresetId,
  property: "opacity" | "pathProgress" | "numberValue",
  frames: readonly Readonly<{ frame: number; value: number }>[],
) => AnimationTrackSchema.parse({ id, preset, property, keyframes: frames });

const vectorTrack = (
  id: string,
  preset: AnimationPresetId,
  property: "position" | "scale",
  frames: readonly Readonly<{
    frame: number;
    value: readonly [number, number];
  }>[],
) => AnimationTrackSchema.parse({ id, preset, property, keyframes: frames });

const scalarPresetTracks = (
  preset: AnimationPresetId,
  node: PresetNode,
  start: number,
): readonly AnimationTrack[] => {
  const end = start + 16;
  const id = `${node.id}-${preset}`;
  if (preset === "fade")
    return [
      scalarTrack(id, preset, "opacity", [
        { frame: start, value: 0 },
        { frame: end, value: 1 },
      ]),
    ];
  if (preset === "draw")
    return [
      scalarTrack(id, preset, "pathProgress", [
        { frame: start, value: 0 },
        { frame: end, value: 1 },
      ]),
    ];
  if (preset === "count-up")
    return [
      scalarTrack(id, preset, "numberValue", [
        { frame: start, value: 0 },
        { frame: end, value: 1 },
      ]),
    ];
  return [];
};

const motionPresetTracks = (
  preset: AnimationPresetId,
  node: PresetNode,
  start: number,
): readonly AnimationTrack[] => {
  const end = start + 16;
  const id = `${node.id}-${preset}`;
  if (preset === "stagger")
    return [
      vectorTrack(id, preset, "position", [
        { frame: start, value: [node.x, node.y + 48] },
        { frame: end, value: [node.x, node.y] },
      ]),
      scalarTrack(`${id}-opacity`, preset, "opacity", [
        { frame: start, value: 0 },
        { frame: end, value: 1 },
      ]),
    ];
  if (preset === "slide")
    return [
      vectorTrack(id, preset, "position", [
        { frame: start, value: [node.x, node.y + 48] },
        { frame: end, value: [node.x, node.y] },
      ]),
    ];
  if (preset === "wipe")
    return [
      vectorTrack(id, preset, "scale", [
        { frame: start, value: [0, 1] },
        { frame: end, value: [1, 1] },
      ]),
    ];
  if (preset === "follow-path")
    return [
      vectorTrack(id, preset, "position", [
        { frame: start, value: [node.x, node.y] },
        { frame: end, value: [node.x + 120, node.y - 80] },
      ]),
    ];
  return [];
};

const twoFrameTracks = (
  preset: AnimationPresetId,
  node: PresetNode,
  start: number,
) => {
  const scalar = scalarPresetTracks(preset, node, start);
  return scalar.length > 0 ? scalar : motionPresetTracks(preset, node, start);
};

const threeFrameTracks = (
  preset: AnimationPresetId,
  node: PresetNode,
  start: number,
): readonly AnimationTrack[] => {
  const id = `${node.id}-${preset}`;
  if (preset === "pulse")
    return [
      scalarTrack(id, preset, "opacity", [
        { frame: start, value: 1 },
        { frame: start + 8, value: 0.65 },
        { frame: start + 16, value: 1 },
      ]),
    ];
  const initial = preset === "pop" ? 0.75 : preset === "scale" ? 0.65 : 1;
  const peak = preset === "emphasis" ? 1.08 : 1;
  return [
    vectorTrack(id, preset, "scale", [
      { frame: start, value: [initial, initial] },
      { frame: start + 8, value: [peak, peak] },
      { frame: start + 16, value: [1, 1] },
    ]),
  ];
};

export const createPresetTracks = (
  preset: AnimationPresetId,
  nodes: readonly PresetNode[],
  startFrame: number,
  staggerGap = 4,
): readonly NodePresetTracks[] =>
  nodes.map((node, index) => {
    const start = startFrame + (preset === "stagger" ? index * staggerGap : 0);
    const first = twoFrameTracks(preset, node, start);
    return {
      nodeId: node.id,
      tracks: first.length > 0 ? first : threeFrameTracks(preset, node, start),
    };
  });
