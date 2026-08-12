import { runMediaProcess } from "./ffmpeg.js";
import { videoArguments, type VideoPreset } from "./export-preset.js";

interface EncodeVideoInput {
  readonly framePattern: string;
  readonly outputPath: string;
  readonly preset: VideoPreset;
  readonly audioPath?: string;
  readonly signal?: AbortSignal;
}

export const encodeVideo = async (input: EncodeVideoInput): Promise<void> => {
  const args = [
    "-y",
    "-framerate",
    String(input.preset.fps),
    "-i",
    input.framePattern,
    ...(input.audioPath === undefined ? [] : ["-i", input.audioPath]),
    ...videoArguments(input.preset),
    ...(input.audioPath === undefined
      ? []
      : [
          "-c:a",
          input.preset.format === "mp4" ? "aac" : "libopus",
          "-shortest",
        ]),
    input.outputPath,
  ];
  await runMediaProcess("ffmpeg", args, {
    ...(input.signal === undefined ? {} : { signal: input.signal }),
  });
};
