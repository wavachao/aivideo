import { createHash } from "node:crypto";
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, relative, resolve, sep } from "node:path";

import {
  SceneGenerationService,
  StoryPlanService,
  type AiProvider,
} from "@scenesvg/ai-core";
import { ProjectSchema, type Project, type StoryPlan } from "@scenesvg/schema";
import {
  createTemplateProject,
  type BrandPreset,
  type CompositionRatio,
  type VisualStyle,
} from "@scenesvg/templates";

import type {
  AssembleNarrationInput,
  NarrationSegment,
} from "../media/assemble-narration.js";
import type { VideoPreset } from "../media/export-preset.js";
import type { SpeechProvider } from "../speech/speech-provider.js";
import {
  normalizeStoryPlanDuration,
  synchronizeSceneDurations,
} from "./normalize-story-plan.js";

export interface GenerateVideoInput {
  readonly script: string;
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
  readonly provenance: {
    readonly aiProvider: string;
    readonly aiBaseUrl: string;
    readonly aiModel: string;
    readonly speechProvider: string;
    readonly speechVoice: string;
  };
}

interface CaptureFramesInput {
  readonly project: Project;
  readonly compositionId: string;
  readonly outputDirectory: string;
}

interface CaptureFramesResult {
  readonly totalFrames: number;
  readonly framePattern: string;
}

interface EncodeInput {
  readonly framePattern: string;
  readonly outputPath: string;
  readonly preset: VideoPreset;
  readonly audioPath?: string;
}

export interface GenerateVideoDependencies {
  readonly aiProvider: AiProvider;
  readonly speechProvider: SpeechProvider;
  readonly assembleNarration: (input: AssembleNarrationInput) => Promise<void>;
  readonly captureFrames: (
    input: CaptureFramesInput,
  ) => Promise<CaptureFramesResult>;
  readonly encodeVideo: (input: EncodeInput) => Promise<void>;
  readonly probeVideo: (path: string) => Promise<unknown>;
}

export interface GeneratedVideo {
  readonly videoPath: string;
  readonly narrationPath: string;
  readonly projectPath: string;
  readonly storyPlanPath: string;
  readonly reportPath: string;
  readonly evidenceFramePaths: readonly string[];
  readonly totalFrames: number;
}

const assertInput = (input: GenerateVideoInput) => {
  if (
    input.script.trim().length < 50 ||
    input.script.length > 8_000 ||
    !Number.isFinite(input.durationSeconds) ||
    input.durationSeconds <= 0 ||
    input.durationSeconds > 300 ||
    Object.values(input.provenance).some(
      (value) => value.trim().length === 0 || value.length > 200,
    )
  )
    throw new Error("VIDEO_INPUT_INVALID");
};

const createScenes = async (
  base: Project,
  plan: StoryPlan,
  provider: AiProvider,
): Promise<Project> => {
  const service = new SceneGenerationService(provider);
  let project = base;
  for (const scene of plan.scenes) {
    const result = await service.generate({
      project,
      storyPlan: plan,
      sceneId: scene.id,
    });
    if (result.status === "failed") throw new Error(result.reason);
    project = result.project;
  }
  return project;
};

const finalizeProject = (
  generated: Project,
  plan: StoryPlan,
  narrationPath: string,
  narrationBytes: number,
): Project => {
  const storyIds = plan.scenes.map(({ id }) => id);
  const storyIdSet = new Set(storyIds);
  let startFrame = 0;
  const captions = plan.scenes.map((scene) => {
    const caption = {
      id: `${scene.id}-caption`,
      sceneId: scene.id,
      startFrame,
      endFrame: startFrame + scene.durationFrames,
      text: scene.narration.slice(0, 2_000),
    };
    startFrame = caption.endFrame;
    return caption;
  });
  return ProjectSchema.parse({
    ...generated,
    compositions: generated.compositions.map((composition) => ({
      ...composition,
      sceneIds: storyIds,
    })),
    scenes: generated.scenes.filter(({ id }) => storyIdSet.has(id)),
    audioTracks: [
      {
        id: `${generated.id}-narration`,
        fileName: basename(narrationPath),
        mediaType: "audio/wav",
        byteLength: narrationBytes,
        startFrame: 0,
        durationFrames: plan.targetDurationFrames,
        volume: 1,
      },
    ],
    captions,
    layoutOverrides: [],
  });
};

const sha256File = async (path: string): Promise<string> =>
  createHash("sha256")
    .update(await readFile(path))
    .digest("hex");

const evidenceIndexes = (totalFrames: number): readonly number[] => [
  0,
  Math.floor(totalFrames / 2),
  totalFrames - 1,
];

export const generateVideo = async (
  input: GenerateVideoInput,
  dependencies: GenerateVideoDependencies,
): Promise<GeneratedVideo> => {
  assertInput(input);
  await mkdir(input.outputDirectory, { recursive: true });
  const workingDirectory = await mkdtemp(resolve(tmpdir(), "scenesvg-video-"));
  const segmentDirectory = resolve(workingDirectory, "speech");
  const frameDirectory = resolve(workingDirectory, "frames");
  await Promise.all([
    mkdir(segmentDirectory, { recursive: true }),
    mkdir(frameDirectory, { recursive: true }),
  ]);
  try {
    const base = createTemplateProject({
      script: input.script,
      useCase: input.useCase,
      ratio: input.ratio,
      durationSeconds: input.durationSeconds,
      narrationMode: "voiceover",
      style: input.style,
      brandPreset: input.brandPreset,
    });
    const rawPlan = await new StoryPlanService(
      dependencies.aiProvider,
    ).generate({
      projectId: base.id,
      sourceText: input.script,
      audience: input.audience,
      goal: input.goal,
      language: input.language,
      fps: base.fps,
      targetDurationFrames: Math.round(input.durationSeconds * base.fps),
    });
    const normalizedPlan = normalizeStoryPlanDuration(rawPlan);
    const speech = await Promise.all(
      normalizedPlan.scenes.map((scene) =>
        dependencies.speechProvider.synthesize({
          segmentId: scene.id,
          text: scene.narration,
          language: normalizedPlan.language,
          outputDirectory: segmentDirectory,
          rate: input.speechRate,
        }),
      ),
    );
    const plan = synchronizeSceneDurations(
      normalizedPlan,
      speech.map(({ durationSeconds }) => durationSeconds),
    );
    const narrationPath = resolve(input.outputDirectory, "narration.wav");
    const segments: readonly NarrationSegment[] = speech.map(
      ({ audioPath }, index) => ({
        audioPath,
        durationFrames: plan.scenes[index]?.durationFrames ?? 0,
      }),
    );
    await dependencies.assembleNarration({
      segments,
      fps: plan.fps,
      outputPath: narrationPath,
    });
    const generated = await createScenes(base, plan, dependencies.aiProvider);
    const narrationInfo = await stat(narrationPath);
    const project = finalizeProject(
      generated,
      plan,
      narrationPath,
      narrationInfo.size,
    );
    const compositionId = project.compositions[0]?.id;
    if (compositionId === undefined) throw new Error("COMPOSITION_NOT_FOUND");
    const captured = await dependencies.captureFrames({
      project,
      compositionId,
      outputDirectory: frameDirectory,
    });
    const videoPath = resolve(input.outputDirectory, "video.mp4");
    await dependencies.encodeVideo({
      framePattern: captured.framePattern,
      outputPath: videoPath,
      preset: { format: "mp4", fps: project.fps, transparent: false },
      audioPath: narrationPath,
    });
    const evidenceDirectory = resolve(input.outputDirectory, "evidence");
    await mkdir(evidenceDirectory, { recursive: true });
    const evidenceFramePaths = await Promise.all(
      evidenceIndexes(captured.totalFrames).map(async (frame, index) => {
        const target = resolve(
          evidenceDirectory,
          `${["first", "middle", "last"][index] ?? "frame"}.png`,
        );
        await copyFile(
          resolve(
            frameDirectory,
            `frame-${String(frame).padStart(6, "0")}.png`,
          ),
          target,
        );
        return target;
      }),
    );
    const projectPath = resolve(input.outputDirectory, "project.json");
    const storyPlanPath = resolve(input.outputDirectory, "story-plan.json");
    const reportPath = resolve(input.outputDirectory, "report.json");
    const probe = await dependencies.probeVideo(videoPath);
    await Promise.all([
      writeFile(projectPath, `${JSON.stringify(project, null, 2)}\n`, "utf8"),
      writeFile(storyPlanPath, `${JSON.stringify(plan, null, 2)}\n`, "utf8"),
      writeFile(
        reportPath,
        `${JSON.stringify(
          {
            schemaVersion: 1,
            videoPath: basename(videoPath),
            videoSha256: await sha256File(videoPath),
            totalFrames: captured.totalFrames,
            fps: project.fps,
            generation: input.provenance,
            probe,
            evidenceFrames: evidenceFramePaths.map((path) =>
              relative(input.outputDirectory, path).split(sep).join("/"),
            ),
          },
          null,
          2,
        )}\n`,
        "utf8",
      ),
    ]);
    return {
      videoPath,
      narrationPath,
      projectPath,
      storyPlanPath,
      reportPath,
      evidenceFramePaths,
      totalFrames: captured.totalFrames,
    };
  } finally {
    await rm(workingDirectory, { recursive: true, force: true });
  }
};
