export type RenderStage =
  "load" | "precheck" | "frames" | "encode" | "upload" | "finalize";

export const RENDER_STAGE_PERCENT: Readonly<Record<RenderStage, number>> = {
  load: 0,
  precheck: 5,
  frames: 10,
  encode: 75,
  upload: 90,
  finalize: 100,
};
