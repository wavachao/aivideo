import type { StoryPlan } from "@scenesvg/schema";
import { useMemo, useState, type Dispatch, type SetStateAction } from "react";

import { GenerationProgress } from "./generation-progress.js";
import { StoryCard } from "./story-card.js";
import { durationAssessment } from "./story-duration.js";

type StoryScene = StoryPlan["scenes"][number];
export type SceneGenerationStatus =
  "pending" | "generating" | "ready" | "failed";

export interface StoryboardGenerationResult {
  readonly status: "ready" | "failed";
  readonly reason?: string;
}

interface StoryboardProps {
  readonly initialPlan: StoryPlan;
  readonly generateScene: (
    scene: StoryScene,
  ) => Promise<StoryboardGenerationResult>;
  readonly onEnterEditor: () => void;
}

const moved = (
  scenes: readonly StoryScene[],
  id: string,
  direction: -1 | 1,
): StoryScene[] => {
  const index = scenes.findIndex((scene) => scene.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= scenes.length) return [...scenes];
  const result = [...scenes];
  const current = result[index];
  const replacement = result[target];
  if (current === undefined || replacement === undefined) return result;
  result[index] = replacement;
  result[target] = current;
  return result;
};

const splitScene = (
  scenes: readonly StoryScene[],
  id: string,
): StoryScene[] => {
  const index = scenes.findIndex((scene) => scene.id === id);
  const scene = scenes[index];
  if (scene === undefined || scene.locked || scenes.length >= 20)
    return [...scenes];
  const firstFrames = Math.max(1, Math.floor(scene.durationFrames / 2));
  const secondFrames = Math.max(1, scene.durationFrames - firstFrames);
  const splitId = `${scene.id}-split-${String(scenes.length + 1)}`;
  const result = [...scenes];
  result.splice(
    index,
    1,
    { ...scene, durationFrames: firstFrames },
    {
      ...scene,
      id: splitId,
      screenText: `${scene.screenText} · 续`,
      durationFrames: secondFrames,
      locked: false,
    },
  );
  return result;
};

const merged = (scenes: readonly StoryScene[], id: string): StoryScene[] => {
  const index = scenes.findIndex((scene) => scene.id === id);
  const scene = scenes[index];
  const next = scenes[index + 1];
  if (scene === undefined || next === undefined || scene.locked)
    return [...scenes];
  const combined: StoryScene = {
    ...scene,
    screenText: `${scene.screenText} / ${next.screenText}`,
    narration: [scene.narration, next.narration].filter(Boolean).join(" "),
    durationFrames: scene.durationFrames + next.durationFrames,
    sourceFactIds: [
      ...new Set([...scene.sourceFactIds, ...next.sourceFactIds]),
    ],
  };
  return scenes
    .filter((_, sceneIndex) => sceneIndex !== index + 1)
    .map((entry) => (entry.id === id ? combined : entry));
};

interface StoryboardGridProps {
  readonly scenes: readonly StoryScene[];
  readonly statuses: Readonly<Record<string, SceneGenerationStatus>>;
  readonly setScenes: Dispatch<SetStateAction<StoryScene[]>>;
  readonly change: (id: string, patch: Partial<StoryScene>) => void;
  readonly runScene: (scene: StoryScene) => Promise<void>;
}

const StoryboardGrid = ({
  scenes,
  statuses,
  setScenes,
  change,
  runScene,
}: StoryboardGridProps) => (
  <section className="story-grid" aria-label="分镜列表">
    {scenes.map((scene, index) => (
      <StoryCard
        key={scene.id}
        scene={scene}
        index={index}
        total={scenes.length}
        status={statuses[scene.id] ?? "pending"}
        onMove={(id, direction) => {
          setScenes((current) => moved(current, id, direction));
        }}
        onSplit={(id) => {
          setScenes((current) => splitScene(current, id));
        }}
        onMerge={(id) => {
          setScenes((current) => merged(current, id));
        }}
        onToggleLock={(id) => {
          const current = scenes.find((entry) => entry.id === id);
          if (current !== undefined) change(id, { locked: !current.locked });
        }}
        onChange={change}
        onRetry={(retryScene) => void runScene(retryScene)}
      />
    ))}
  </section>
);

const StoryboardHeader = ({
  scenes,
  totalFrames,
  fps,
  onGenerate,
}: {
  readonly scenes: readonly StoryScene[];
  readonly totalFrames: number;
  readonly fps: number;
  readonly onGenerate: () => void;
}) => (
  <header className="storyboard-header">
    <div>
      <p className="eyebrow">STORYBOARD</p>
      <h1>先确认叙事，再生成画面。</h1>
      <p>
        {scenes.length} 个场景 · {(totalFrames / fps).toFixed(1)} 秒
      </p>
    </div>
    <button
      className="button button-primary"
      type="button"
      onClick={onGenerate}
    >
      确认并生成场景
    </button>
  </header>
);

const useStoryboardState = (
  initialPlan: StoryPlan,
  generateScene: StoryboardProps["generateScene"],
) => {
  const [scenes, setScenes] = useState<StoryScene[]>([...initialPlan.scenes]);
  const [statuses, setStatuses] = useState<
    Record<string, SceneGenerationStatus>
  >({});
  const totalFrames = useMemo(
    () => scenes.reduce((sum, scene) => sum + scene.durationFrames, 0),
    [scenes],
  );
  const setStatus = (id: string, status: SceneGenerationStatus) => {
    setStatuses((current) => ({ ...current, [id]: status }));
  };
  const runScene = async (scene: StoryScene) => {
    setStatus(scene.id, "generating");
    try {
      const result = await generateScene(scene);
      setStatus(scene.id, result.status);
    } catch {
      setStatus(scene.id, "failed");
    }
  };
  const generateAll = async () => {
    for (const scene of scenes) await runScene(scene);
  };
  const change = (id: string, patch: Partial<StoryScene>) => {
    setScenes((current) =>
      current.map((scene) =>
        scene.id === id ? { ...scene, ...patch } : scene,
      ),
    );
    setStatus(id, "pending");
  };
  return {
    scenes,
    statuses,
    totalFrames,
    setScenes,
    runScene,
    generateAll,
    change,
  };
};

export const Storyboard = ({
  initialPlan,
  generateScene,
  onEnterEditor,
}: StoryboardProps) => {
  const state = useStoryboardState(initialPlan, generateScene);
  const duration = durationAssessment(
    state.totalFrames,
    initialPlan.targetDurationFrames,
  );
  const ready = Object.values(state.statuses).some(
    (status) => status === "ready",
  );

  return (
    <main className="storyboard-page">
      <StoryboardHeader
        scenes={state.scenes}
        totalFrames={state.totalFrames}
        fps={initialPlan.fps}
        onGenerate={() => void state.generateAll()}
      />
      {duration.status !== "on-target" && (
        <div className="duration-warning" role="alert">
          {duration.status === "over" ? "超出目标时长" : "低于目标时长"}：
          {Math.abs(duration.differenceFrames)} 帧
        </div>
      )}
      <GenerationProgress
        statuses={state.statuses}
        total={state.scenes.length}
      />
      <StoryboardGrid
        scenes={state.scenes}
        statuses={state.statuses}
        setScenes={state.setScenes}
        change={state.change}
        runScene={state.runScene}
      />
      <footer className="storyboard-footer">
        <span>已就绪的场景不会因其他场景失败而丢失。</span>
        <button
          className="button button-ghost"
          type="button"
          disabled={!ready}
          onClick={onEnterEditor}
        >
          进入编辑器
        </button>
      </footer>
    </main>
  );
};
