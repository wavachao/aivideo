import { useEffect, useState } from "react";
import { ReorderScenesCommand, type EditorStore } from "@scenesvg/editor-store";
import type { Project, Scene } from "@scenesvg/schema";

import { CanvasStage } from "../canvas/canvas-stage.js";
import { SceneList } from "../scenes/scene-list.js";
import { useEditorStore } from "./editor-provider.js";

interface EditorLayoutProps {
  readonly storageKey: string;
}

interface EditorHeaderProps {
  readonly project: Project;
  readonly dimensions: string;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly undo: EditorStore["undo"];
  readonly redo: EditorStore["redo"];
}

const EditorHeader = ({
  project,
  dimensions,
  canUndo,
  canRedo,
  undo,
  redo,
}: EditorHeaderProps) => (
  <header className="editor-header">
    <span className="brand-mark compact">
      <span aria-hidden="true">S</span>
    </span>
    <div>
      <h1>{project.title}</h1>
      <p>已保存在此设备 · {dimensions}</p>
    </div>
    <div className="history-actions">
      <button
        className="button button-ghost"
        type="button"
        disabled={!canUndo}
        onClick={undo}
      >
        撤销
      </button>
      <button
        className="button button-ghost"
        type="button"
        disabled={!canRedo}
        onClick={redo}
      >
        重做
      </button>
    </div>
  </header>
);

const EditorPanels = ({
  scene,
  frame,
}: {
  readonly scene: Scene | undefined;
  readonly frame: number;
}) => (
  <>
    <aside className="inspector" aria-label="属性检查器">
      <div className="panel-heading">
        <span>属性</span>
        <span>{scene?.purpose}</span>
      </div>
      <p className="panel-empty">选择画布中的元素以编辑属性。</p>
    </aside>
    <section className="timeline-placeholder" aria-label="时间轴">
      <div className="timeline-controls">
        <button type="button" aria-label="播放">
          ▶
        </button>
        <strong>{String(frame).padStart(4, "0")}f</strong>
      </div>
      <div className="timeline-track">
        <span>
          {scene?.purpose} · {scene?.templateId}
        </span>
      </div>
    </section>
  </>
);

const sceneStartFrame = (
  project: Project,
  sceneIds: readonly string[],
  selectedSceneId: string,
) =>
  sceneIds
    .slice(0, Math.max(0, sceneIds.indexOf(selectedSceneId)))
    .reduce(
      (total, id) =>
        total +
        (project.scenes.find((scene) => scene.id === id)?.durationFrames ?? 0),
      0,
    );

export const EditorLayout = ({ storageKey }: EditorLayoutProps) => {
  const project = useEditorStore((state) => state.project);
  const execute = useEditorStore((state) => state.execute);
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);
  const canUndo = useEditorStore((state) => state.canUndo);
  const canRedo = useEditorStore((state) => state.canRedo);
  const composition = project.compositions[0];
  const [selectedSceneId, setSelectedSceneId] = useState(
    composition?.sceneIds[0] ?? "",
  );
  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(project));
  }, [project, storageKey]);
  if (composition === undefined) return null;
  const selectedScene = project.scenes.find(({ id }) => id === selectedSceneId);
  const start = sceneStartFrame(project, composition.sceneIds, selectedSceneId);
  const frame =
    start + Math.min(18, Math.max(0, (selectedScene?.durationFrames ?? 1) - 1));
  return (
    <div className="editor-shell">
      <EditorHeader
        project={project}
        dimensions={`${String(composition.width)} × ${String(composition.height)}`}
        canUndo={canUndo}
        canRedo={canRedo}
        undo={undo}
        redo={redo}
      />
      <SceneList
        scenes={project.scenes}
        selectedSceneId={selectedSceneId}
        onSelect={setSelectedSceneId}
        onReorder={(sceneIds) => {
          execute(new ReorderScenesCommand(sceneIds));
        }}
      />
      <CanvasStage compositionId={composition.id} frame={frame} />
      <EditorPanels scene={selectedScene} frame={frame} />
      <output data-testid="project-json" hidden>
        {JSON.stringify(project)}
      </output>
    </div>
  );
};
