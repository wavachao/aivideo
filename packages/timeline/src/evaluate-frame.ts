import type {
  AnimationTrack,
  BrandColorToken,
  BrandTokens,
  ColorValue,
  Node,
} from "@scenesvg/schema";
import { NodeSchema } from "@scenesvg/schema";

import { interpolateTrack } from "./interpolate-track.js";
import { sceneAtFrame } from "./scene-cursor.js";
import type {
  EvaluatedComposition,
  EvaluatedNode,
  EvaluatedNodeState,
  EvaluateFrameInput,
  WorldTransform,
} from "./types.js";
import { TimelineEvaluationError } from "./types.js";

const tokenKey: Readonly<Record<BrandColorToken, keyof BrandTokens["colors"]>> =
  {
    "brand.colors.background": "background",
    "brand.colors.surface": "surface",
    "brand.colors.textPrimary": "textPrimary",
    "brand.colors.textSecondary": "textSecondary",
    "brand.colors.accent": "accent",
    "brand.colors.positive": "positive",
    "brand.colors.warning": "warning",
  };

const resolveColor = (value: ColorValue, brand: BrandTokens): string =>
  value.startsWith("#")
    ? value
    : brand.colors[tokenKey[value as BrandColorToken]];

const createState = (node: Node, brand: BrandTokens): EvaluatedNodeState => {
  const state: EvaluatedNodeState = {
    position: [node.props.x, node.props.y],
    scale:
      node.type === "group" ? [node.props.scaleX, node.props.scaleY] : [1, 1],
    rotation: node.props.rotation,
    opacity: node.props.opacity,
  };
  if ("fill" in node.props) {
    state.fill = resolveColor(node.props.fill, brand);
  } else if ("color" in node.props) {
    state.fill = resolveColor(node.props.color, brand);
  }
  if ("stroke" in node.props) {
    state.stroke = resolveColor(node.props.stroke, brand);
  }
  if (
    "strokeDashoffset" in node.props &&
    node.props.strokeDashoffset !== undefined
  ) {
    state.strokeDashoffset = node.props.strokeDashoffset;
  }
  if ("pathProgress" in node.props && node.props.pathProgress !== undefined) {
    state.pathProgress = node.props.pathProgress;
  }
  if (node.type === "chart") {
    state.chartColors = node.props.series.map(({ color }) =>
      resolveColor(color, brand),
    );
  }
  return state;
};

const resolveColorTrack = (
  track: AnimationTrack,
  brand: BrandTokens,
): AnimationTrack => {
  if (track.property !== "fill" && track.property !== "stroke") {
    return track;
  }
  return {
    ...track,
    keyframes: track.keyframes.map((keyframe) => ({
      ...keyframe,
      value: resolveColor(keyframe.value, brand),
    })),
  };
};

const applyTrack = (
  state: EvaluatedNodeState,
  track: AnimationTrack,
  frame: number,
  brand: BrandTokens,
) => {
  const value = interpolateTrack(resolveColorTrack(track, brand), frame);
  switch (track.property) {
    case "position":
    case "scale":
      state[track.property] = value as [number, number];
      break;
    case "rotation":
    case "opacity":
    case "strokeDashoffset":
    case "pathProgress":
    case "textReveal":
    case "numberValue":
      state[track.property] = value as number;
      break;
    case "fill":
    case "stroke":
      state[track.property] = value as string;
      break;
  }
};

const createEvaluatedNode = (
  node: Node,
  frame: number,
  brand: BrandTokens,
): EvaluatedNode => {
  const state = createState(node, brand);
  node.animations.forEach((track) => {
    applyTrack(state, track, frame, brand);
  });
  const evaluated = {
    id: node.id,
    type: node.type,
    ...(node.name === undefined ? {} : { name: node.name }),
    ...(node.locked === undefined ? {} : { locked: node.locked }),
    props: structuredClone(node.props),
    state,
    worldTransform: {
      position: [...state.position],
      scale: [...state.scale],
      rotation: state.rotation,
      opacity: state.opacity,
    },
  };
  return evaluated as EvaluatedNode;
};

const nodeForComposition = (
  node: Node,
  project: EvaluateFrameInput["project"],
  compositionId: string,
): Node => {
  const override = project.layoutOverrides?.find(
    (item) => item.compositionId === compositionId && item.nodeId === node.id,
  );
  if (override === undefined) return node;
  const x = override.props.x ?? node.props.x;
  const y = override.props.y ?? node.props.y;
  const deltaX = x - node.props.x;
  const deltaY = y - node.props.y;
  const animations = node.animations.map((track) =>
    track.property === "position"
      ? {
          ...track,
          keyframes: track.keyframes.map((keyframe) => ({
            ...keyframe,
            value: [keyframe.value[0] + deltaX, keyframe.value[1] + deltaY],
          })),
        }
      : track,
  );
  return NodeSchema.parse({
    ...node,
    props: { ...node.props, ...override.props },
    animations,
  });
};

const composeTransform = (
  parent: WorldTransform,
  local: EvaluatedNodeState,
): WorldTransform => {
  const radians = (parent.rotation * Math.PI) / 180;
  const scaledX = local.position[0] * parent.scale[0];
  const scaledY = local.position[1] * parent.scale[1];
  const rotatedX = scaledX * Math.cos(radians) - scaledY * Math.sin(radians);
  const rotatedY = scaledX * Math.sin(radians) + scaledY * Math.cos(radians);
  return {
    position: [parent.position[0] + rotatedX, parent.position[1] + rotatedY],
    scale: [parent.scale[0] * local.scale[0], parent.scale[1] * local.scale[1]],
    rotation: parent.rotation + local.rotation,
    opacity: parent.opacity * local.opacity,
  };
};

const assignWorldTransforms = (nodes: EvaluatedNode[]) => {
  const parentByChild = new Map<string, EvaluatedNode>();
  nodes.forEach((node) => {
    if (node.type === "group") {
      node.props.childIds.forEach((childId) =>
        parentByChild.set(childId, node),
      );
    }
  });

  const resolve = (
    node: EvaluatedNode,
    visiting: ReadonlySet<string>,
  ): WorldTransform => {
    const parent = parentByChild.get(node.id);
    if (parent === undefined || visiting.has(parent.id)) {
      return node.worldTransform;
    }
    const nextVisiting = new Set(visiting).add(node.id);
    parent.worldTransform = resolve(parent, nextVisiting);
    node.worldTransform = composeTransform(parent.worldTransform, node.state);
    return node.worldTransform;
  };

  nodes.forEach((node) => resolve(node, new Set()));
};

const hiddenNodeIds = (nodes: readonly Node[]) => {
  const hidden = new Set(
    nodes
      .filter(({ hidden: isHidden }) => isHidden === true)
      .map(({ id }) => id),
  );
  let changed = true;
  while (changed) {
    changed = false;
    nodes.forEach((node) => {
      if (node.type === "group" && hidden.has(node.id)) {
        node.props.childIds.forEach((childId) => {
          if (!hidden.has(childId)) {
            hidden.add(childId);
            changed = true;
          }
        });
      }
    });
  }
  return hidden;
};

const freezeDeep = (value: unknown): void => {
  if (typeof value !== "object" || value === null) {
    return;
  }
  Object.values(value as Record<string, unknown>).forEach((child) => {
    freezeDeep(child);
  });
  Object.freeze(value);
};

export const evaluateFrame = (
  input: EvaluateFrameInput,
): EvaluatedComposition => {
  const composition = input.project.compositions.find(
    ({ id }) => id === input.compositionId,
  );
  if (composition === undefined) {
    throw new TimelineEvaluationError("COMPOSITION_NOT_FOUND");
  }
  const cursor = sceneAtFrame(input.project, input.compositionId, input.frame);
  const hidden = hiddenNodeIds(cursor.scene.nodes);
  const nodes = cursor.scene.nodes
    .filter((node) => !hidden.has(node.id))
    .map((node) =>
      createEvaluatedNode(
        nodeForComposition(node, input.project, input.compositionId),
        cursor.localFrame,
        input.project.brand,
      ),
    );
  assignWorldTransforms(nodes);

  const result: EvaluatedComposition = {
    id: composition.id,
    width: composition.width,
    height: composition.height,
    frame: input.frame,
    totalFrames: cursor.totalFrames,
    scene: {
      id: cursor.scene.id,
      purpose: cursor.scene.purpose,
      templateId: cursor.scene.templateId,
      sceneIndex: cursor.sceneIndex,
      localFrame: cursor.localFrame,
      startFrame: cursor.startFrame,
      endFrame: cursor.endFrame,
    },
    brand: structuredClone(input.project.brand),
    nodes,
  };
  freezeDeep(result);
  return result;
};
