import { runMediaProcess } from "./ffmpeg.js";

export interface MuxAudioInput {
  readonly videoPath: string;
  readonly narrationPath: string;
  readonly musicPath?: string;
  readonly outputPath: string;
  readonly signal?: AbortSignal;
}

export const muxAudioArguments = (input: MuxAudioInput): readonly string[] => {
  const args = ["-y", "-i", input.videoPath, "-i", input.narrationPath];
  if (input.musicPath !== undefined) args.push("-i", input.musicPath);
  if (input.musicPath !== undefined)
    args.push(
      "-filter_complex",
      "[2:a][1:a]sidechaincompress=threshold=0.05:ratio=8[ducked];[1:a][ducked]amix=inputs=2[a]",
      "-map",
      "0:v",
      "-map",
      "[a]",
    );
  else args.push("-map", "0:v", "-map", "1:a");
  args.push("-c:v", "copy", "-c:a", "aac", "-shortest", input.outputPath);
  return args;
};

export const muxAudio = async (input: MuxAudioInput): Promise<void> => {
  const args = muxAudioArguments(input);
  await runMediaProcess("ffmpeg", args, {
    ...(input.signal === undefined ? {} : { signal: input.signal }),
  });
};
