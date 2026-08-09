import type { StoryPlan } from "@scenesvg/schema";

import type { SceneGenerationStatus } from "./storyboard.js";

type StoryScene = StoryPlan["scenes"][number];

interface StoryCardProps {
  readonly scene: StoryScene;
  readonly index: number;
  readonly total: number;
  readonly status: SceneGenerationStatus;
  readonly onMove: (id: string, direction: -1 | 1) => void;
  readonly onSplit: (id: string) => void;
  readonly onMerge: (id: string) => void;
  readonly onToggleLock: (id: string) => void;
  readonly onChange: (id: string, patch: Partial<StoryScene>) => void;
  readonly onRetry: (scene: StoryScene) => void;
}

const StatusLabel = ({
  status,
}: {
  readonly status: SceneGenerationStatus;
}) => {
  if (status === "generating")
    return <span className="status-chip">生成中</span>;
  if (status === "ready")
    return <span className="status-chip status-ready">已就绪</span>;
  if (status === "failed")
    return <span className="status-chip status-failed">生成失败</span>;
  return <span className="status-chip">待生成</span>;
};

const StoryContent = ({
  scene,
  onChange,
}: Pick<StoryCardProps, "scene" | "onChange">) => (
  <>
    <label className="story-field">
      <span>画面文案</span>
      <textarea
        aria-label={`场景文案：${scene.id}`}
        value={scene.screenText}
        disabled={scene.locked}
        onChange={(event) => {
          onChange(scene.id, { screenText: event.target.value });
        }}
      />
    </label>
    <div className="story-meta">
      <label>
        <span>时长（帧）</span>
        <input
          aria-label={`时长（帧）：${scene.id}`}
          type="number"
          min={1}
          value={scene.durationFrames}
          disabled={scene.locked}
          onChange={(event) => {
            onChange(scene.id, {
              durationFrames: Math.max(1, Number(event.target.value)),
            });
          }}
        />
      </label>
      <span>{scene.visualStructure}</span>
    </div>
  </>
);

const MoveActions = ({
  scene,
  index,
  total,
  onMove,
}: Pick<StoryCardProps, "scene" | "index" | "total" | "onMove">) => (
  <>
    <button
      type="button"
      aria-label={`上移：${scene.screenText}`}
      disabled={index === 0}
      onClick={() => {
        onMove(scene.id, -1);
      }}
    >
      ↑
    </button>
    <button
      type="button"
      aria-label={`下移：${scene.screenText}`}
      disabled={index === total - 1}
      onClick={() => {
        onMove(scene.id, 1);
      }}
    >
      ↓
    </button>
  </>
);

const EditActions = (props: StoryCardProps) => (
  <>
    <button
      type="button"
      aria-label={`拆分：${props.scene.id}`}
      disabled={props.scene.locked || props.total >= 20}
      onClick={() => {
        props.onSplit(props.scene.id);
      }}
    >
      拆分
    </button>
    <button
      type="button"
      aria-label={`与下一幕合并：${props.scene.id}`}
      disabled={props.scene.locked || props.index === props.total - 1}
      onClick={() => {
        props.onMerge(props.scene.id);
      }}
    >
      合并
    </button>
    <button
      type="button"
      aria-label={`${props.scene.locked ? "解锁" : "锁定"}：${props.scene.id}`}
      onClick={() => {
        props.onToggleLock(props.scene.id);
      }}
    >
      {props.scene.locked ? "解锁" : "锁定"}
    </button>
    {props.status === "failed" && (
      <button
        className="retry-button"
        type="button"
        onClick={() => {
          props.onRetry(props.scene);
        }}
      >
        重试
      </button>
    )}
  </>
);

export const StoryCard = ({
  scene,
  index,
  total,
  status,
  onMove,
  onSplit,
  onMerge,
  onToggleLock,
  onChange,
  onRetry,
}: StoryCardProps) => (
  <article
    className={`story-card${scene.locked ? " is-locked" : ""}`}
    data-testid={`story-card-${scene.id}`}
  >
    <header>
      <div>
        <span className="story-index">
          {String(index + 1).padStart(2, "0")}
        </span>
        <span className="purpose-chip">{scene.purpose}</span>
      </div>
      <StatusLabel status={status} />
    </header>
    <StoryContent scene={scene} onChange={onChange} />
    <footer className="story-actions">
      <MoveActions scene={scene} index={index} total={total} onMove={onMove} />
      <EditActions
        scene={scene}
        index={index}
        total={total}
        status={status}
        onMove={onMove}
        onSplit={onSplit}
        onMerge={onMerge}
        onToggleLock={onToggleLock}
        onChange={onChange}
        onRetry={onRetry}
      />
    </footer>
  </article>
);
