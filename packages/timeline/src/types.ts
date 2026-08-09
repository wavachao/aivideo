import type { BrandTokens, Node, Project, Scene } from "@scenesvg/schema";

export type TimelineErrorCode =
  | "COMPOSITION_NOT_FOUND"
  | "FRAME_OUT_OF_RANGE"
  | "INTERPOLATION_VALUE_MISMATCH"
  | "SCENE_NOT_FOUND";

export class TimelineEvaluationError extends Error {
  readonly code: TimelineErrorCode;

  constructor(code: TimelineErrorCode) {
    super(`[${code}] Timeline evaluation failed.`);
    this.name = "TimelineEvaluationError";
    this.code = code;
  }
}

export interface EvaluateFrameInput {
  readonly project: Project;
  readonly compositionId: string;
  readonly frame: number;
}

export interface SceneCursor {
  readonly scene: Scene;
  readonly sceneId: string;
  readonly sceneIndex: number;
  readonly localFrame: number;
  readonly startFrame: number;
  readonly endFrame: number;
  readonly totalFrames: number;
}

export interface EvaluatedNodeState {
  position: [number, number];
  scale: [number, number];
  rotation: number;
  opacity: number;
  fill?: string;
  stroke?: string;
  strokeDashoffset?: number;
  pathProgress?: number;
  textReveal?: number;
  numberValue?: number;
  chartColors?: readonly string[];
}

export interface WorldTransform {
  position: [number, number];
  scale: [number, number];
  rotation: number;
  opacity: number;
}

interface EvaluatedNodeFor<NodeType extends Node> {
  readonly id: NodeType["id"];
  readonly type: NodeType["type"];
  readonly name?: string;
  readonly locked?: boolean;
  readonly props: NodeType["props"];
  readonly state: EvaluatedNodeState;
  worldTransform: WorldTransform;
}

export type EvaluatedNode = Node extends infer NodeType
  ? NodeType extends Node
    ? EvaluatedNodeFor<NodeType>
    : never
  : never;

export interface EvaluatedComposition {
  readonly id: string;
  readonly width: number;
  readonly height: number;
  readonly frame: number;
  readonly totalFrames: number;
  readonly scene: {
    readonly id: string;
    readonly purpose: Scene["purpose"];
    readonly templateId: string;
    readonly sceneIndex: number;
    readonly localFrame: number;
    readonly startFrame: number;
    readonly endFrame: number;
  };
  readonly brand: BrandTokens;
  readonly nodes: readonly EvaluatedNode[];
}
