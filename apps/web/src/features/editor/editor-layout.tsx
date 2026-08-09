import { useEffect, useState } from "react";
import { ReorderScenesCommand, type EditorStore } from "@scenesvg/editor-store";
import type { Project } from "@scenesvg/schema";

import { CanvasStage } from "../canvas/canvas-stage.js";
import { CompositionSwitcher } from "../composition/composition-switcher.js";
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
  readonly activeCompositionId: string;
  readonly onSelectComposition: (id: string) => void;
}

const EditorHeader = ({
  project,
  dimensions,
  canUndo,
  canRedo,
  undo,
  redo,
  activeCompositionId,
  onSelectComposition,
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
      <CompositionSwitcher
        compositions={project.compositions}
        activeId={activeCompositionId}
        onSelect={onSelectComposition}
      />
      <a
        className="button button-ghost"
        download={`${project.id}.json`}
        href={`data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(project))}`}
      >
        导出项目 JSON
      </a>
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

const compositionFrames = (project: Project, sceneIds: readonly string[]) =>
  sceneIds.reduce(
    (sum, id) =>
      sum +
      (project.scenes.find((scene) => scene.id === id)?.durationFrames ?? 0),
    0,
  );

const useProjectPersistence = (project: Project, storageKey: string) => {
  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(project));
  }, [project, storageKey]);
};

const useProjectPlayback = (fps: number, totalFrames: number) =>
  usePlayback({
    fps,
    totalFrames,
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)")
      .matches,
  });

interface EditorBodyProps {
  readonly project: Project;
  readonly compositionId: string;
  readonly sceneIds: readonly string[];
  readonly selectedSceneId: string;
  readonly setSelectedSceneId: (id: string) => void;
  readonly execute: EditorStore["execute"];
  readonly seek: (frame: number) => void;
  readonly frame: number;
  readonly isPlaying: boolean;
  readonly play: () => void;
  readonly pause: () => void;
}

const EditorBody = (props: EditorBodyProps) => (
  <>
    <SceneList
      scenes={props.project.scenes}
      selectedSceneId={props.selectedSceneId}
      onSelect={(sceneId) => {
        props.setSelectedSceneId(sceneId);
        props.seek(sceneStartFrame(props.project, props.sceneIds, sceneId));
      }}
      onReorder={(sceneIds) => {
        props.execute(new ReorderScenesCommand(sceneIds));
      }}
    />
    <CanvasStage compositionId={props.compositionId} frame={props.frame} />
    <Inspector />
    <Timeline
      compositionId={props.compositionId}
      frame={props.frame}
      onSeek={props.seek}
      isPlaying={props.isPlaying}
      onTogglePlay={props.isPlaying ? props.pause : props.play}
    />
    <output data-testid="project-json" hidden>
      {JSON.stringify(props.project)}
    </output>
  </>
);

export const EditorLayout = ({ storageKey }: EditorLayoutProps) => {
  const project = useEditorStore((state) => state.project);
  const execute = useEditorStore((state) => state.execute);
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);
  const canUndo = useEditorStore((state) => state.canUndo);
  const canRedo = useEditorStore((state) => state.canRedo);
  const setSelection = useEditorStore((state) => state.setSelection);
  const [activeCompositionId, setActiveCompositionId] = useState(
    project.compositions[0]?.id ?? "",
  );
  const composition =
    project.compositions.find(({ id }) => id === activeCompositionId) ??
    project.compositions[0];
  const [selectedSceneId, setSelectedSceneId] = useState(
    composition?.sceneIds[0] ?? "",
  );
  useProjectPersistence(project, storageKey);
  const totalFrames =
    composition === undefined
      ? 1
      : compositionFrames(project, composition.sceneIds);
  const playback = useProjectPlayback(project.fps, totalFrames);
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
        activeCompositionId={composition.id}
        onSelectComposition={(id) => {
          setActiveCompositionId(id);
          const next = project.compositions.find((item) => item.id === id);
          setSelectedSceneId(next?.sceneIds[0] ?? "");
          setSelection(new Set());
          playback.seek(0);
        }}
      />
      <EditorBody
        project={project}
        compositionId={composition.id}
        sceneIds={composition.sceneIds}
        selectedSceneId={selectedSceneId}
        setSelectedSceneId={setSelectedSceneId}
        execute={execute}
        seek={playback.seek}
        frame={playback.frame}
        isPlaying={playback.isPlaying}
        play={playback.play}
        pause={playback.pause}
      />
    </div>
  );
};
