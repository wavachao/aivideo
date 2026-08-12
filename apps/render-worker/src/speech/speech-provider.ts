import { execFile } from "node:child_process";
import { access, mkdir, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { promisify } from "node:util";

import { ffprobe } from "../media/ffprobe.js";

const execute = promisify(execFile);

export interface SpeechRequest {
  readonly segmentId: string;
  readonly text: string;
  readonly language: string;
  readonly outputDirectory: string;
  readonly rate: string;
}

export interface SpeechArtifact {
  readonly segmentId: string;
  readonly audioPath: string;
  readonly subtitlePath: string;
  readonly durationSeconds: number;
}

export interface SpeechProvider {
  synthesize(request: SpeechRequest): Promise<SpeechArtifact>;
}

export type CommandRunner = (
  command: string,
  args: readonly string[],
) => Promise<void>;

type DurationProbe = (path: string) => Promise<number>;

export interface CommandSpeechConfig {
  readonly command: string;
  readonly voice: string;
}

export type SpeechProviderErrorCode =
  | "SPEECH_INPUT_INVALID"
  | "SPEECH_SYNTHESIS_FAILED"
  | "SPEECH_ARTIFACT_INVALID";

export class SpeechProviderError extends Error {
  constructor(readonly code: SpeechProviderErrorCode) {
    super(code);
    this.name = "SpeechProviderError";
  }
}

const runCommand: CommandRunner = async (command, args) => {
  await execute(command, [...args], { maxBuffer: 1024 * 1024 });
};

const probeDuration: DurationProbe = async (path) => {
  const value = (await ffprobe(path)) as {
    readonly format?: { readonly duration?: string };
  };
  return Number(value.format?.duration);
};

const validRequest = (request: SpeechRequest) =>
  /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u.test(request.segmentId) &&
  request.text.trim().length > 0 &&
  request.text.length <= 8_000 &&
  request.language.length >= 2 &&
  request.language.length <= 35 &&
  /^[+-]\d{1,3}%$/u.test(request.rate);

export class CommandSpeechProvider implements SpeechProvider {
  constructor(
    private readonly config: CommandSpeechConfig,
    private readonly runner: CommandRunner = runCommand,
    private readonly durationProbe: DurationProbe = probeDuration,
  ) {}

  async synthesize(request: SpeechRequest): Promise<SpeechArtifact> {
    if (!validRequest(request))
      throw new SpeechProviderError("SPEECH_INPUT_INVALID");
    await mkdir(request.outputDirectory, { recursive: true });
    const inputPath = resolve(
      request.outputDirectory,
      `${request.segmentId}-narration.txt`,
    );
    const audioPath = resolve(
      request.outputDirectory,
      `${request.segmentId}-narration.mp3`,
    );
    const subtitlePath = resolve(
      request.outputDirectory,
      `${request.segmentId}-narration.srt`,
    );
    await writeFile(inputPath, request.text, { encoding: "utf8", mode: 0o600 });
    try {
      await this.runner(this.config.command, [
        "--file",
        inputPath,
        "--voice",
        this.config.voice,
        "--rate",
        request.rate,
        "--write-media",
        audioPath,
        "--write-subtitles",
        subtitlePath,
      ]);
      await Promise.all([access(audioPath), access(subtitlePath)]);
      const durationSeconds = await this.durationProbe(audioPath);
      if (!Number.isFinite(durationSeconds) || durationSeconds <= 0)
        throw new SpeechProviderError("SPEECH_ARTIFACT_INVALID");
      return {
        segmentId: request.segmentId,
        audioPath,
        subtitlePath,
        durationSeconds,
      };
    } catch (error) {
      if (error instanceof SpeechProviderError) throw error;
      throw new SpeechProviderError("SPEECH_SYNTHESIS_FAILED");
    } finally {
      await rm(inputPath, { force: true });
    }
  }
}
