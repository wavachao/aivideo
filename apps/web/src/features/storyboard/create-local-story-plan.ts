import {
  StoryPlanSchema,
  type Project,
  type StoryPlan,
} from "@scenesvg/schema";

const purposes = [
  "Hook",
  "Context",
  "Claim",
  "Evidence",
  "Process",
  "Summary",
] as const;
const structures = [
  "hook-title",
  "three-point-list",
  "kpi",
  "comparison",
  "process",
  "quote",
] as const;

const sceneText = (source: string, index: number): string => {
  const chunks = source
    .split(/[。！？.!?\n]/u)
    .map((value) => value.trim())
    .filter(Boolean);
  return (
    chunks[index % Math.max(1, chunks.length)]?.slice(0, 180) ??
    source.slice(0, 180)
  );
};

export const createLocalStoryPlan = (project: Project): StoryPlan => {
  const fact = project.sourceFacts[0];
  if (fact === undefined) throw new Error("PROJECT_SOURCE_FACT_MISSING");
  const targetDurationFrames = project.scenes.reduce(
    (sum, scene) => sum + scene.durationFrames,
    0,
  );
  const baseFrames = Math.floor(targetDurationFrames / purposes.length);
  const scenes = purposes.map((purpose, index) => ({
    id: `${project.id}-story-${String(index + 1)}`,
    purpose,
    screenText: sceneText(fact.text, index),
    narration: sceneText(fact.text, index),
    visualStructure: structures[index] ?? "hook-title",
    durationFrames:
      index === purposes.length - 1
        ? targetDurationFrames - baseFrames * (purposes.length - 1)
        : baseFrames,
    sourceFactIds: [fact.id],
    locked: false,
  }));
  return StoryPlanSchema.parse({
    id: `${project.id}-story-plan`,
    audience: "内容受众",
    goal: project.title,
    language: "zh-CN",
    fps: project.fps,
    targetDurationFrames,
    sourceFacts: [fact],
    scenes,
  });
};
