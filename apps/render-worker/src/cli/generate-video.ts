import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { OpenAiCompatibleProvider } from "@scenesvg/ai-core";
import type {
  BrandPreset,
  CompositionRatio,
  VisualStyle,
} from "@scenesvg/templates";

import { captureProjectFrames } from "../browser/capture-project-frames.js";
import { launchRenderBrowser } from "../browser/render-browser.js";
import { assembleNarration } from "../media/assemble-narration.js";
import { encodeVideo } from "../media/encode-video.js";
import { ffprobe } from "../media/ffprobe.js";
import { generateVideo } from "../pipeline/generate-video.js";
import { CommandSpeechProvider } from "../speech/speech-provider.js";
import { parseVideoEnvironment } from "./video-config.js";

interface Arguments {
  readonly scriptPath: string;
  readonly outputDirectory: string;
  readonly durationSeconds: number;
  readonly ratio: CompositionRatio;
  readonly useCase: string;
  readonly audience: string;
  readonly goal: string;
  readonly language: string;
  readonly style: VisualStyle;
  readonly brandPreset: BrandPreset;
  readonly speechRate: string;
}

const option = (values: readonly string[], name: string, fallback?: string) => {
  const index = values.indexOf(name);
  const value = index === -1 ? fallback : values[index + 1];
  if (value === undefined || value.startsWith("--"))
    throw new Error(`VIDEO_ARGUMENT_INVALID:${name}`);
  return value;
};

const oneOf = <T extends string>(
  value: string,
  options: readonly T[],
  name: string,
): T => {
  if (!options.includes(value as T))
    throw new Error(`VIDEO_ARGUMENT_INVALID:${name}`);
  return value as T;
};

const parseArguments = (values: readonly string[]): Arguments => {
  const durationSeconds = Number(option(values, "--duration", "30"));
  if (
    !Number.isInteger(durationSeconds) ||
    durationSeconds < 1 ||
    durationSeconds > 300
  )
    throw new Error("VIDEO_ARGUMENT_INVALID:--duration");
  return {
    scriptPath: resolve(option(values, "--script")),
    outputDirectory: resolve(
      option(values, "--output", "artifacts/generated-video"),
    ),
    durationSeconds,
    ratio: oneOf(
      option(values, "--ratio", "16:9"),
      ["9:16", "16:9", "1:1"],
      "--ratio",
    ),
    useCase: option(values, "--use-case", "产品讲解"),
    audience: option(values, "--audience", "希望高效创作视频的产品团队"),
    goal: option(values, "--goal", "用可信、精彩的叙事解释核心价值"),
    language: option(values, "--language", "zh-CN"),
    style: oneOf(
      option(values, "--style", "editorial"),
      ["editorial", "minimal", "bold"],
      "--style",
    ),
    brandPreset: oneOf(
      option(values, "--brand", "midnight"),
      ["midnight", "paper", "cobalt"],
      "--brand",
    ),
    speechRate: option(values, "--speech-rate", "+0%"),
  };
};

const main = async () => {
  const args = parseArguments(process.argv.slice(2));
  const environment = parseVideoEnvironment(process.env);
  const script = await readFile(args.scriptPath, "utf8");
  const aiProvider = new OpenAiCompatibleProvider(environment.ai);
  const speechProvider = new CommandSpeechProvider(environment.speech);
  const result = await generateVideo(
    {
      script,
      ...args,
      provenance: {
        aiProvider: "openai-compatible",
        aiBaseUrl: environment.ai.baseUrl,
        aiModel: environment.ai.model,
        speechProvider: "edge-command",
        speechVoice: environment.speech.voice,
      },
    },
    {
      aiProvider,
      speechProvider,
      assembleNarration,
      encodeVideo,
      probeVideo: ffprobe,
      captureFrames: async (input) => {
        const browser = await launchRenderBrowser({
          renderOrigin: "http://127.0.0.1",
          assetOrigin: "http://127.0.0.1",
        });
        try {
          return await captureProjectFrames({
            ...input,
            page: browser.page,
            onFrame: (frame, total) => {
              if (frame === total || frame % 30 === 0)
                process.stderr.write(
                  `\rRendering ${String(frame)}/${String(total)} frames`,
                );
            },
          });
        } finally {
          process.stderr.write("\n");
          await browser.close();
        }
      },
    },
  );
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
};

await main();
