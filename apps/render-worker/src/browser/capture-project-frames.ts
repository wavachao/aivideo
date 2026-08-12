import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

import type { Project } from "@scenesvg/schema";
import { renderStaticSvg } from "@scenesvg/svg-renderer";
import { evaluateFrame } from "@scenesvg/timeline";

interface SvgLocator {
  screenshot(options: {
    readonly path: string;
    readonly type: "png";
    readonly animations: "disabled";
  }): Promise<unknown>;
}

export interface SvgCapturePage {
  setViewportSize(size: {
    readonly width: number;
    readonly height: number;
  }): Promise<unknown>;
  setContent(content: string): Promise<unknown>;
  locator(selector: "svg"): SvgLocator;
}

export interface CaptureProjectFramesInput {
  readonly page: SvgCapturePage;
  readonly project: Project;
  readonly compositionId: string;
  readonly outputDirectory: string;
  readonly onFrame?: (frame: number, totalFrames: number) => void;
}

const framePath = (directory: string, frame: number) =>
  resolve(directory, `frame-${String(frame).padStart(6, "0")}.png`);

export const captureProjectFrames = async (
  input: CaptureProjectFramesInput,
): Promise<{ readonly totalFrames: number; readonly framePattern: string }> => {
  const composition = input.project.compositions.find(
    ({ id }) => id === input.compositionId,
  );
  if (composition === undefined) throw new Error("COMPOSITION_NOT_FOUND");
  const totalFrames = composition.sceneIds.reduce((total, sceneId) => {
    const scene = input.project.scenes.find(({ id }) => id === sceneId);
    if (scene === undefined) throw new Error("SCENE_NOT_FOUND");
    return total + scene.durationFrames;
  }, 0);
  await mkdir(input.outputDirectory, { recursive: true });
  await input.page.setViewportSize({
    width: composition.width,
    height: composition.height,
  });
  for (let frame = 0; frame < totalFrames; frame += 1) {
    const evaluated = evaluateFrame({
      project: input.project,
      compositionId: input.compositionId,
      frame,
    });
    const svg = renderStaticSvg(evaluated);
    await input.page.setContent(
      `<style>html,body{margin:0;background:transparent;overflow:hidden}</style>${svg}`,
    );
    await input.page.locator("svg").screenshot({
      path: framePath(input.outputDirectory, frame),
      type: "png",
      animations: "disabled",
    });
    input.onFrame?.(frame + 1, totalFrames);
  }
  return {
    totalFrames,
    framePattern: resolve(input.outputDirectory, "frame-%06d.png"),
  };
};
