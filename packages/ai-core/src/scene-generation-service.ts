import {
  ProjectSchema,
  type Project,
  type Scene,
  type StoryPlan,
} from "@scenesvg/schema";
import { getTemplate, templateIds } from "@scenesvg/templates";
import { z } from "zod";

import type { AiProvider } from "./provider.js";

const SlotValueSchema = z.union([z.string(), z.number(), z.array(z.number())]);
const SceneDraftSchema = z
  .object({
    templateId: z.enum(templateIds),
    slots: z.record(z.string(), SlotValueSchema),
  })
  .strict();

export type SceneGenerationFailureReason =
  "STORY_SCENE_NOT_FOUND" | "AI_PROVIDER_FAILED";

export type SceneGenerationResult =
  | {
      readonly sceneId: string;
      readonly status: "ready";
      readonly scene: Scene;
      readonly project: Project;
      readonly warning?: "SAFE_TEMPLATE_FALLBACK";
    }
  | {
      readonly sceneId: string;
      readonly status: "failed";
      readonly reason: SceneGenerationFailureReason;
    };

export interface GenerateSceneInput {
  readonly project: Project;
  readonly storyPlan: StoryPlan;
  readonly sceneId: string;
}

const compositionSize = (project: Project) => {
  const composition = project.compositions[0];
  if (composition === undefined) throw new Error("PROJECT_COMPOSITION_MISSING");
  return { width: composition.width, height: composition.height };
};

const upsertScene = (
  project: Project,
  storyPlan: StoryPlan,
  scene: Scene,
): Project => {
  const previous = project.scenes.find(({ id }) => id === scene.id);
  const oldNodeIds = new Set(previous?.nodes.map(({ id }) => id) ?? []);
  const sourceFacts = new Map(
    [...project.sourceFacts, ...storyPlan.sourceFacts].map((fact) => [
      fact.id,
      fact,
    ]),
  );
  return ProjectSchema.parse({
    ...project,
    scenes:
      previous === undefined
        ? [...project.scenes, scene]
        : project.scenes.map((entry) =>
            entry.id === scene.id ? scene : entry,
          ),
    compositions: project.compositions.map((composition) => ({
      ...composition,
      sceneIds: composition.sceneIds.includes(scene.id)
        ? composition.sceneIds
        : [...composition.sceneIds, scene.id],
    })),
    sourceFacts: [...sourceFacts.values()],
    layoutOverrides: project.layoutOverrides?.filter(
      ({ nodeId }) => !oldNodeIds.has(nodeId),
    ),
  });
};

const createdScene = (
  input: GenerateSceneInput,
  templateId: (typeof templateIds)[number],
  slots: Record<string, string | number | readonly number[]>,
): Scene => {
  const storyScene = input.storyPlan.scenes.find(
    ({ id }) => id === input.sceneId,
  );
  if (storyScene === undefined) throw new Error("STORY_SCENE_NOT_FOUND");
  const enrichedSlots = enrichVisualSlots(
    templateId,
    slots,
    storyScene.screenText,
    storyScene.narration,
    input.storyPlan.goal,
  );
  const scene = getTemplate(templateId).create({
    sceneId: storyScene.id,
    composition: compositionSize(input.project),
    slots: enrichedSlots,
    brand: input.project.brand,
  });
  return {
    ...scene,
    purpose: storyScene.purpose,
    durationFrames: storyScene.durationFrames,
    locked: storyScene.locked,
    nodes: scene.nodes.map((node) => ({
      ...node,
      sourceFactIds: storyScene.sourceFactIds,
    })),
  };
};

const conciseParts = (...sources: string[]): string[] => {
  const parts = sources
    .flatMap((source) => source.split(/[。！？.!?；;,，:：]/u))
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .map((part) => part.slice(0, 120));
  return [...new Set(parts)];
};

const enrichVisualSlots = (
  templateId: (typeof templateIds)[number],
  slots: Record<string, string | number | readonly number[]>,
  screenText: string,
  narration: string,
  goal: string,
): Record<string, string | number | readonly number[]> => {
  const copy = conciseParts(screenText, narration, goal);
  const pick = (index: number) =>
    copy[index] ?? copy[0] ?? screenText.slice(0, 120);
  const title =
    typeof slots["title"] === "string" && slots["title"].length > 0
      ? slots["title"]
      : screenText;
  if (["comparison", "timeline", "process"].includes(templateId))
    return {
      ...slots,
      title,
      subtitle: slots["subtitle"] ?? narration.slice(0, 180),
      item1: slots["item1"] ?? pick(0),
      item2: slots["item2"] ?? pick(1),
      item3: slots["item3"] ?? pick(2),
    };
  if (templateId === "icon-grid")
    return {
      ...slots,
      title,
      subtitle: slots["subtitle"] ?? narration.slice(0, 180),
      item1: slots["item1"] ?? pick(0),
      item2: slots["item2"] ?? pick(1),
      item3: slots["item3"] ?? pick(2),
      label: slots["label"] ?? pick(3),
    };
  if (templateId === "quote")
    return {
      ...slots,
      title,
      quote: slots["quote"] ?? narration.slice(0, 300),
      author: slots["author"] ?? "SOURCE NARRATION",
    };
  if (templateId === "cta")
    return {
      ...slots,
      title,
      subtitle: slots["subtitle"] ?? narration.slice(0, 180),
      cta: slots["cta"] ?? goal.slice(0, 100),
    };
  return slots;
};

const fallbackScene = (input: GenerateSceneInput): Scene => {
  const storyScene = input.storyPlan.scenes.find(
    ({ id }) => id === input.sceneId,
  );
  if (storyScene === undefined) throw new Error("STORY_SCENE_NOT_FOUND");
  return createdScene(input, "hook-title", {
    eyebrow: storyScene.purpose,
    title: storyScene.screenText,
    subtitle: storyScene.narration.slice(0, 500),
  });
};

const parsedProviderScene = (
  output: unknown,
  input: GenerateSceneInput,
): Scene | undefined => {
  const draft = SceneDraftSchema.safeParse(output);
  if (!draft.success) return undefined;
  try {
    return createdScene(input, draft.data.templateId, draft.data.slots);
  } catch {
    return undefined;
  }
};

export class SceneGenerationService {
  constructor(private readonly provider: AiProvider) {}

  async generate(input: GenerateSceneInput): Promise<SceneGenerationResult> {
    const storyScene = input.storyPlan.scenes.find(
      ({ id }) => id === input.sceneId,
    );
    if (storyScene === undefined)
      return {
        sceneId: input.sceneId,
        status: "failed",
        reason: "STORY_SCENE_NOT_FOUND",
      };
    const existing = input.project.scenes.find(
      ({ id }) => id === input.sceneId,
    );
    if (storyScene.locked && existing !== undefined)
      return {
        sceneId: input.sceneId,
        status: "ready",
        scene: existing,
        project: input.project,
      };
    try {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const output = await this.provider.generateScene({
          projectId: input.project.id,
          storyPlan: input.storyPlan,
          sceneId: input.sceneId,
        });
        const scene = parsedProviderScene(output, input);
        if (scene !== undefined)
          return {
            sceneId: input.sceneId,
            status: "ready",
            scene,
            project: upsertScene(input.project, input.storyPlan, scene),
          };
      }
      const scene = fallbackScene(input);
      return {
        sceneId: input.sceneId,
        status: "ready",
        scene,
        project: upsertScene(input.project, input.storyPlan, scene),
        warning: "SAFE_TEMPLATE_FALLBACK",
      };
    } catch {
      return {
        sceneId: input.sceneId,
        status: "failed",
        reason: "AI_PROVIDER_FAILED",
      };
    }
  }
}
