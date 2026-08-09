import type { Project } from "@scenesvg/schema";

import { TimelineEvaluationError, type SceneCursor } from "./types.js";

export const sceneAtFrame = (
  project: Project,
  compositionId: string,
  frame: number,
): SceneCursor => {
  const composition = project.compositions.find(
    ({ id }) => id === compositionId,
  );
  if (composition === undefined) {
    throw new TimelineEvaluationError("COMPOSITION_NOT_FOUND");
  }

  const scenes = composition.sceneIds.map((sceneId) => {
    const scene = project.scenes.find(({ id }) => id === sceneId);
    if (scene === undefined) {
      throw new TimelineEvaluationError("SCENE_NOT_FOUND");
    }
    return scene;
  });
  const totalFrames = scenes.reduce(
    (total, scene) => total + scene.durationFrames,
    0,
  );
  if (!Number.isInteger(frame) || frame < 0 || frame >= totalFrames) {
    throw new TimelineEvaluationError("FRAME_OUT_OF_RANGE");
  }

  let startFrame = 0;
  for (const [sceneIndex, scene] of scenes.entries()) {
    const endFrame = startFrame + scene.durationFrames - 1;
    if (frame <= endFrame) {
      return {
        scene,
        sceneId: scene.id,
        sceneIndex,
        localFrame: frame - startFrame,
        startFrame,
        endFrame,
        totalFrames,
      };
    }
    startFrame = endFrame + 1;
  }
  throw new TimelineEvaluationError("FRAME_OUT_OF_RANGE");
};
