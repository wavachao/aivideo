export interface CanvasPoint {
  readonly x: number;
  readonly y: number;
}

export interface PointerTransform {
  readonly nodeIds: readonly string[];
  readonly from: CanvasPoint;
  readonly to: CanvasPoint;
}

interface PointerTransformInput {
  readonly nodeIds: readonly string[];
  readonly start: CanvasPoint;
  readonly end: CanvasPoint;
  readonly pixelsPerUnit: number;
}

export const createPointerTransform = ({
  nodeIds,
  start,
  end,
  pixelsPerUnit,
}: PointerTransformInput): PointerTransform => {
  if (!Number.isFinite(pixelsPerUnit) || pixelsPerUnit <= 0) {
    throw new Error("[POINTER_SCALE_INVALID] Canvas scale must be positive.");
  }
  return {
    nodeIds: [...nodeIds],
    from: start,
    to: {
      x: start.x + (end.x - start.x) / pixelsPerUnit,
      y: start.y + (end.y - start.y) / pixelsPerUnit,
    },
  };
};
