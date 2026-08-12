import { StoryPlanSchema, type StoryPlan } from "@scenesvg/schema";

export const normalizeStoryPlanDuration = (plan: StoryPlan): StoryPlan => {
  if (plan.targetDurationFrames < plan.scenes.length)
    throw new Error("STORY_DURATION_INVALID");
  const modelTotal = plan.scenes.reduce(
    (total, scene) => total + scene.durationFrames,
    0,
  );
  const exact = plan.scenes.map(
    (scene) => (scene.durationFrames / modelTotal) * plan.targetDurationFrames,
  );
  const allocated = exact.map((frames) => Math.max(1, Math.floor(frames)));
  let remaining =
    plan.targetDurationFrames -
    allocated.reduce((total, frames) => total + frames, 0);
  const order = exact
    .map((frames, index) => ({ index, remainder: frames - Math.floor(frames) }))
    .sort(
      (left, right) =>
        right.remainder - left.remainder || left.index - right.index,
    );
  for (let index = 0; remaining > 0; index += 1) {
    const target = order[index % order.length];
    if (target !== undefined)
      allocated[target.index] = (allocated[target.index] ?? 0) + 1;
    remaining -= 1;
  }
  return StoryPlanSchema.parse({
    ...plan,
    scenes: plan.scenes.map((scene, index) => ({
      ...scene,
      durationFrames: allocated[index],
    })),
  });
};

export const synchronizeSceneDurations = (
  plan: StoryPlan,
  narrationDurationSeconds: readonly number[],
): StoryPlan => {
  if (
    narrationDurationSeconds.length !== plan.scenes.length ||
    narrationDurationSeconds.some(
      (duration) => !Number.isFinite(duration) || duration <= 0,
    )
  )
    throw new Error("NARRATION_SCENE_MISMATCH");
  const scenes = plan.scenes.map((scene, index) => ({
    ...scene,
    durationFrames: Math.max(
      scene.durationFrames,
      Math.ceil((narrationDurationSeconds[index] ?? 0) * plan.fps),
    ),
  }));
  return StoryPlanSchema.parse({
    ...plan,
    targetDurationFrames: scenes.reduce(
      (total, scene) => total + scene.durationFrames,
      0,
    ),
    scenes,
  });
};
