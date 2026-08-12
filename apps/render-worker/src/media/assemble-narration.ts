import { runMediaProcess } from "./ffmpeg.js";

export interface NarrationSegment {
  readonly audioPath: string;
  readonly durationFrames: number;
}

export interface AssembleNarrationInput {
  readonly segments: readonly NarrationSegment[];
  readonly fps: 24 | 25 | 30;
  readonly outputPath: string;
  readonly signal?: AbortSignal;
}

const seconds = (frames: number, fps: number): string =>
  Number((frames / fps).toFixed(6)).toString();

export const narrationArguments = (
  input: AssembleNarrationInput,
): readonly string[] => {
  if (
    input.segments.length === 0 ||
    input.segments.some(
      ({ audioPath, durationFrames }) =>
        audioPath.length === 0 ||
        !Number.isInteger(durationFrames) ||
        durationFrames <= 0,
    )
  )
    throw new Error("NARRATION_SEGMENTS_INVALID");
  const inputs = input.segments.flatMap(({ audioPath }) => ["-i", audioPath]);
  const filters = input.segments.map(({ durationFrames }, index) => {
    const duration = seconds(durationFrames, input.fps);
    return `[${String(index)}:a]apad=whole_dur=${duration},atrim=duration=${duration}[a${String(index)}]`;
  });
  const streams = input.segments
    .map((_, index) => `[a${String(index)}]`)
    .join("");
  const concat = `${streams}concat=n=${String(input.segments.length)}:v=0:a=1[out]`;
  return [
    "-y",
    ...inputs,
    "-filter_complex",
    [...filters, concat].join(";"),
    "-map",
    "[out]",
    "-c:a",
    "pcm_s16le",
    input.outputPath,
  ];
};

export const assembleNarration = async (
  input: AssembleNarrationInput,
): Promise<void> => {
  await runMediaProcess("ffmpeg", narrationArguments(input), {
    ...(input.signal === undefined ? {} : { signal: input.signal }),
  });
};
