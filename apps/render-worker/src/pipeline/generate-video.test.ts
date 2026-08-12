import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";

import type { AiProvider } from "@scenesvg/ai-core";
import { ProjectSchema, type Project, type StoryPlan } from "@scenesvg/schema";
import { describe, expect, it, vi } from "vitest";

import type { AssembleNarrationInput } from "../media/assemble-narration.js";
import type {
  SpeechProvider,
  SpeechRequest,
} from "../speech/speech-provider.js";
import { generateVideo } from "./generate-video.js";

const storyPlan: StoryPlan = {
  id: "acceptance-plan",
  audience: "产品团队",
  goal: "解释结构化视频",
  language: "zh-CN",
  fps: 30,
  targetDurationFrames: 180,
  sourceFacts: [
    {
      id: "fact-one",
      text: "项目场景图是业务真源。",
      needsVerification: false,
    },
  ],
  scenes: [
    {
      id: "scene-one",
      purpose: "Hook",
      screenText: "一份真源",
      narration: "一份结构化场景图，驱动画面和导出。",
      visualStructure: "hook-title",
      durationFrames: 90,
      sourceFactIds: ["fact-one"],
      locked: false,
    },
    {
      id: "scene-two",
      purpose: "Summary",
      screenText: "稳定成片",
      narration: "同一套逐帧计算，让预览与成片保持一致。",
      visualStructure: "hook-title",
      durationFrames: 90,
      sourceFactIds: ["fact-one"],
      locked: false,
    },
  ],
};

describe("generateVideo", () => {
  it("orchestrates AI, per-scene speech, shared-frame capture and real encoding boundaries", async () => {
    const directory = await mkdtemp(
      resolve(tmpdir(), "scenesvg-pipeline-test-"),
    );
    const outputDirectory = resolve(directory, "output");
    let sceneIndex = 0;
    const generateStoryPlan = vi.fn(() => Promise.resolve(storyPlan));
    const generateScene = vi.fn(() =>
      Promise.resolve({
        templateId: "hook-title",
        slots: {
          eyebrow: storyPlan.scenes[sceneIndex]?.purpose ?? "Scene",
          title: storyPlan.scenes[sceneIndex++]?.screenText ?? "Scene",
          subtitle: "结构化、安全、可验证。",
        },
      }),
    );
    const aiProvider: AiProvider = {
      generateStoryPlan,
      generateScene,
      generatePatch: vi.fn(() => Promise.resolve({})),
    };
    const synthesize = vi.fn(async (request: SpeechRequest) => {
      const audioPath = resolve(
        request.outputDirectory,
        `${request.segmentId}.mp3`,
      );
      const subtitlePath = resolve(
        request.outputDirectory,
        `${request.segmentId}.srt`,
      );
      await writeFile(audioPath, "audio");
      await writeFile(subtitlePath, "subtitle");
      return {
        segmentId: request.segmentId,
        audioPath,
        subtitlePath,
        durationSeconds: request.segmentId === "scene-one" ? 2 : 4,
      };
    });
    const speechProvider: SpeechProvider = {
      synthesize,
    };
    const assembleNarration = vi.fn(
      async ({ outputPath }: AssembleNarrationInput) => {
        await writeFile(outputPath, "narration");
      },
    );
    const captureFrames = vi.fn(
      async ({
        project,
        outputDirectory: frames,
      }: {
        project: Project;
        outputDirectory: string;
      }) => {
        const totalFrames = project.scenes.reduce(
          (total, scene) => total + scene.durationFrames,
          0,
        );
        for (const frame of [0, Math.floor(totalFrames / 2), totalFrames - 1])
          await writeFile(
            resolve(frames, `frame-${String(frame).padStart(6, "0")}.png`),
            "png",
          );
        return { totalFrames, framePattern: resolve(frames, "frame-%06d.png") };
      },
    );
    const encode = vi.fn(async ({ outputPath }: { outputPath: string }) => {
      await writeFile(outputPath, "video");
    });

    const result = await generateVideo(
      {
        script:
          "项目场景图是业务真源，画面、旁白和视频都是经过验证的派生产物。".repeat(
            2,
          ),
        outputDirectory,
        durationSeconds: 6,
        ratio: "16:9",
        useCase: "产品讲解",
        audience: "产品团队",
        goal: "解释结构化视频",
        language: "zh-CN",
        style: "editorial",
        brandPreset: "midnight",
        speechRate: "+0%",
        provenance: {
          aiProvider: "scripted-test",
          aiBaseUrl: "http://127.0.0.1",
          aiModel: "fixture-model",
          speechProvider: "test-speech",
          speechVoice: "fixture-voice",
        },
      },
      {
        aiProvider,
        speechProvider,
        assembleNarration,
        captureFrames,
        encodeVideo: encode,
        probeVideo: vi.fn(() => Promise.resolve({ format: { duration: "7" } })),
      },
    );

    expect(result.totalFrames).toBe(210);
    expect(generateScene).toHaveBeenCalledTimes(2);
    expect(synthesize).toHaveBeenCalledTimes(2);
    expect(assembleNarration).toHaveBeenCalledWith(
      expect.objectContaining({
        segments: [
          expect.objectContaining({ durationFrames: 90 }),
          expect.objectContaining({ durationFrames: 120 }),
        ],
      }),
    );
    expect(captureFrames).toHaveBeenCalledOnce();
    expect(encode).toHaveBeenCalledOnce();
    const project = ProjectSchema.parse(
      JSON.parse(await readFile(result.projectPath, "utf8")),
    );
    expect(project.compositions[0]?.sceneIds).toEqual([
      "scene-one",
      "scene-two",
    ]);
    expect(project.scenes.map(({ id }) => id)).toEqual([
      "scene-one",
      "scene-two",
    ]);
    expect(result.evidenceFramePaths).toHaveLength(3);
    const report = JSON.parse(await readFile(result.reportPath, "utf8")) as {
      readonly evidenceFrames: readonly string[];
    };
    expect(report.evidenceFrames).toEqual([
      "evidence/first.png",
      "evidence/middle.png",
      "evidence/last.png",
    ]);
    expect(report).toMatchObject({
      generation: {
        aiProvider: "scripted-test",
        aiBaseUrl: "http://127.0.0.1",
        aiModel: "fixture-model",
        speechProvider: "test-speech",
        speechVoice: "fixture-voice",
      },
    });
  });
});
