import type { Scene } from "@scenesvg/schema";

interface SceneListProps {
  readonly scenes: readonly Scene[];
  readonly selectedSceneId: string;
  readonly onSelect: (sceneId: string) => void;
  readonly onReorder: (sceneIds: readonly string[]) => void;
}

const moveScene = (
  scenes: readonly Scene[],
  index: number,
  offset: -1 | 1,
): readonly string[] => {
  const ids = scenes.map(({ id }) => id);
  const target = index + offset;
  if (target < 0 || target >= ids.length) return ids;
  const currentId = ids[index];
  const targetId = ids[target];
  if (currentId === undefined || targetId === undefined) return ids;
  ids[index] = targetId;
  ids[target] = currentId;
  return ids;
};

export const SceneList = ({
  scenes,
  selectedSceneId,
  onSelect,
  onReorder,
}: SceneListProps) => (
  <nav className="scene-rail" aria-label="场景列表">
    <div className="panel-heading">
      <span>场景</span>
      <button type="button" aria-label="添加场景">
        ＋
      </button>
    </div>
    <ol className="scene-list">
      {scenes.map((scene, index) => (
        <li key={scene.id}>
          <button
            className={`scene-card${scene.id === selectedSceneId ? " active" : ""}`}
            type="button"
            aria-pressed={scene.id === selectedSceneId}
            onClick={() => {
              onSelect(scene.id);
            }}
          >
            <span>{String(index + 1).padStart(2, "0")}</span>
            <strong>{scene.purpose}</strong>
            <small>{scene.durationFrames / 30} 秒</small>
          </button>
          <div className="scene-order-actions">
            <button
              type="button"
              disabled={index === 0}
              aria-label={`上移场景 ${String(index + 1)}`}
              onClick={() => {
                onReorder(moveScene(scenes, index, -1));
              }}
            >
              ↑
            </button>
            <button
              type="button"
              disabled={index === scenes.length - 1}
              aria-label={`下移场景 ${String(index + 1)}`}
              onClick={() => {
                onReorder(moveScene(scenes, index, 1));
              }}
            >
              ↓
            </button>
          </div>
        </li>
      ))}
    </ol>
  </nav>
);
