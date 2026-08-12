import { createHash } from "node:crypto";
import { readFile, rm } from "node:fs/promises";
import { resolve } from "node:path";

import type { AiProvider } from "@scenesvg/ai-core";
import type { StoryPlan } from "@scenesvg/schema";
import { expect, it } from "vitest";

import { captureProjectFrames } from "../browser/capture-project-frames.js";
import { launchRenderBrowser } from "../browser/render-browser.js";
import { assembleNarration } from "../media/assemble-narration.js";
import { encodeVideo } from "../media/encode-video.js";
import { ffprobe } from "../media/ffprobe.js";
import { CommandSpeechProvider } from "../speech/speech-provider.js";
import { generateVideo } from "./generate-video.js";

const outputDirectory = resolve(
  process.cwd(),
  "../../test-results/render/real-pipeline",
);
const speechCommand = process.env["SCENESVG_REAL_TTS_COMMAND"];
const sourceText =
  "SceneSVG 让结构化场景图成为视频真源。预览与导出共享同一套逐帧计算，旁白按真实时长同步。";
const plan: StoryPlan = {
  id: "real-media-plan",
  audience: "产品团队",
  goal: "验证真实媒体链路",
  language: "zh-CN",
  fps: 30,
  targetDurationFrames: 120,
  sourceFacts: [
    { id: "real-fact", text: sourceText, needsVerification: false },
  ],
  scenes: [
    {
      id: "real-hook",
      purpose: "Hook",
      screenText: "视频，也可以有真源",
      narration: "视频不必是一条无法解释的像素流。",
      visualStructure: "hook-title",
      durationFrames: 60,
      sourceFactIds: ["real-fact"],
      locked: false,
    },
    {
      id: "real-summary",
      purpose: "Summary",
      screenText: "从结构到成片",
      narration: "同一份场景图驱动画面、旁白和稳定导出。",
      visualStructure: "three-point-list",
      durationFrames: 60,
      sourceFactIds: ["real-fact"],
      locked: false,
    },
  ],
};

const provider: AiProvider = {
  generateStoryPlan: () => Promise.resolve(plan),
  generateScene: ({ sceneId }) =>
    Promise.resolve(
      sceneId === "real-hook"
        ? {
            templateId: "hook-title",
            slots: {
              eyebrow: "SCENESVG",
              title: "视频，也可以有真源",
              subtitle: "结构化、可编辑、可复现",
            },
          }
        : {
            templateId: "three-point-list",
            slots: {
              title: "从结构到成片",
              item1: "可信脚本",
              item2: "同步旁白",
              item3: "稳定导出",
            },
          },
    ),
  generatePatch: () => Promise.resolve({}),
};

const realMediaTest = speechCommand === undefined ? it.skip : it;

realMediaTest(
  "creates playable narrated media through real TTS, Chromium and FFmpeg",
  async () => {
    await rm(outputDirectory, { recursive: true, force: true });
    const result = await generateVideo(
      {
        script: sourceText.repeat(2),
        outputDirectory,
        durationSeconds: 4,
        ratio: "16:9",
        useCase: "产品讲解",
        audience: plan.audience,
        goal: plan.goal,
        language: plan.language,
        style: "editorial",
        brandPreset: "midnight",
        speechRate: "+10%",
        provenance: {
          aiProvider: "scripted-test",
          aiBaseUrl: "http://127.0.0.1",
          aiModel: "real-media-fixture",
          speechProvider: "edge-command",
          speechVoice: "zh-CN-XiaoxiaoNeural",
        },
      },
      {
        aiProvider: provider,
        speechProvider: new CommandSpeechProvider({
          command: speechCommand ?? "edge-tts",
          voice: "zh-CN-XiaoxiaoNeural",
        }),
        assembleNarration,
        encodeVideo,
        probeVideo: ffprobe,
        captureFrames: async (input) => {
          const browser = await launchRenderBrowser({
            renderOrigin: "http://127.0.0.1",
            assetOrigin: "http://127.0.0.1",
          });
          try {
            return await captureProjectFrames({ ...input, page: browser.page });
          } finally {
            await browser.close();
          }
        },
      },
    );
    const probe = (await ffprobe(result.videoPath)) as {
      readonly streams?: readonly { readonly codec_type?: string }[];
      readonly format?: { readonly duration?: string; readonly size?: string };
    };
    expect(
      probe.streams?.some(({ codec_type }) => codec_type === "video"),
    ).toBe(true);
    expect(
      probe.streams?.some(({ codec_type }) => codec_type === "audio"),
    ).toBe(true);
    expect(Number(probe.format?.duration)).toBeGreaterThan(4);
    expect(Number(probe.format?.size)).toBeGreaterThan(100_000);
    const hashes = await Promise.all(
      result.evidenceFramePaths.map(async (path) =>
        createHash("sha256")
          .update(await readFile(path))
          .digest("hex"),
      ),
    );
    expect(new Set(hashes).size).toBe(3);
  },
  180_000,
);
