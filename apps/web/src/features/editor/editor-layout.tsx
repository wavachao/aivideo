import { useEffect, useState } from "react";
import { ReorderScenesCommand, type EditorStore } from "@scenesvg/editor-store";
import type { Project } from "@scenesvg/schema";

import { CanvasStage } from "../canvas/canvas-stage.js";
import { Inspector } from "../inspector/inspector.js";
import { usePlayback } from "../player/use-playback.js";
import { SceneList } from "../scenes/scene-list.js";
import { Timeline } from "../timeline/timeline.js";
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
  const totalFrames =
    composition?.sceneIds.reduce(
      (sum, id) =>
        sum +
        (project.scenes.find((scene) => scene.id === id)?.durationFrames ?? 0),
      0,
    ) ?? 1;
  const playback = usePlayback({
    fps: project.fps,
    totalFrames,
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)")
      .matches,
  });
  if (composition === undefined) return null;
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
        onSelect={(sceneId) => {
          setSelectedSceneId(sceneId);
          playback.seek(
            sceneStartFrame(project, composition.sceneIds, sceneId),
          );
        }}
        onReorder={(sceneIds) => {
          execute(new ReorderScenesCommand(sceneIds));
        }}
      />
      <CanvasStage compositionId={composition.id} frame={playback.frame} />
      <Inspector />
      <Timeline
        compositionId={composition.id}
        frame={playback.frame}
        onSeek={playback.seek}
        isPlaying={playback.isPlaying}
        onTogglePlay={playback.isPlaying ? playback.pause : playback.play}
      />
      <output data-testid="project-json" hidden>
        {JSON.stringify(project)}
      </output>
    </div>
  );
};
