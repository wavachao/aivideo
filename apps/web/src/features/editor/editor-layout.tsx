import { useCallback, useState } from "react";
import { ReorderScenesCommand, type EditorStore } from "@scenesvg/editor-store";
import { ProjectSchema, type Project } from "@scenesvg/schema";

import { CanvasStage } from "../canvas/canvas-stage.js";
import { CompositionSwitcher } from "../composition/composition-switcher.js";
import { Inspector } from "../inspector/inspector.js";
import { usePlayback } from "../player/use-playback.js";
import { SceneList } from "../scenes/scene-list.js";
import { ConflictDialog } from "../save/conflict-dialog.js";
import {
  AutosaveConflictError,
  type AutosaveStatus,
  useAutosave,
} from "../save/use-autosave.js";
import { Timeline } from "../timeline/timeline.js";
import { ExportDialog } from "../export/export-dialog.js";
import {
  cancelVideo,
  loadRenderJob,
  queueVideo,
} from "../export/export-api-client.js";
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
  readonly saveStatus: AutosaveStatus;
  readonly onOpenExport: () => void;
}

const saveStatusLabel: Readonly<Record<AutosaveStatus, string>> = {
  idle: "无待保存修改",
  pending: "等待自动保存",
  saving: "正在自动保存",
  saved: "已自动保存",
  conflict: "保存冲突",
  failed: "自动保存失败",
};

const EditorHeader = ({
  project,
  dimensions,
  canUndo,
  canRedo,
  undo,
  redo,
  activeCompositionId,
  onSelectComposition,
  saveStatus,
  onOpenExport,
}: EditorHeaderProps) => (
  <header className="editor-header">
    <span className="brand-mark compact">
      <span aria-hidden="true">S</span>
    </span>
    <div>
      <h1>{project.title}</h1>
      <p>
        {saveStatusLabel[saveStatus]} · {dimensions}
      </p>
    </div>
    <div className="history-actions">
      <CompositionSwitcher
        compositions={project.compositions}
        activeId={activeCompositionId}
        onSelect={onSelectComposition}
      />
      <button
        className="button button-ghost"
        type="button"
        onClick={onOpenExport}
      >
        导出
      </button>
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

const storedProject = (storageKey: string): Project | undefined => {
  const stored = localStorage.getItem(storageKey);
  if (stored === null) return undefined;
  try {
    const result = ProjectSchema.safeParse(JSON.parse(stored) as unknown);
    return result.success ? result.data : undefined;
  } catch {
    return undefined;
  }
};

const useLocalAutosave = (
  project: Project,
  commandRevision: number,
  storageKey: string,
) => {
  const save = useCallback(
    (draft: Project, baseRevision: number) => {
      const remote = storedProject(storageKey);
      if (remote !== undefined && remote.revision !== baseRevision)
        return Promise.reject(new AutosaveConflictError(remote));
      const saved = ProjectSchema.parse({
        ...draft,
        revision: baseRevision + 1,
      });
      localStorage.setItem(storageKey, JSON.stringify(saved));
      return Promise.resolve({ revision: saved.revision });
    },
    [storageKey],
  );
  const reloadRemote = useCallback(() => {
    window.location.reload();
  }, []);
  const saveCopy = useCallback(
    (draft: Project) => {
      const copyId = `${draft.id.slice(0, 96)}-copy-${String(commandRevision)}`;
      const copy = ProjectSchema.parse({ ...draft, id: copyId, revision: 0 });
      localStorage.setItem(`scenesvg:project:${copyId}`, JSON.stringify(copy));
    },
    [commandRevision],
  );
  return useAutosave({
    project,
    commandRevision,
    save,
    reloadRemote,
    saveCopy,
  });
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

interface ConflictStateProps {
  readonly status: AutosaveStatus;
  readonly reloadRemote: () => void;
  readonly saveCopy: () => void;
}

const ConflictState = ({
  status,
  reloadRemote,
  saveCopy,
}: ConflictStateProps) =>
  status === "conflict" ? (
    <ConflictDialog onReload={reloadRemote} onSaveCopy={saveCopy} />
  ) : null;

export const EditorLayout = ({ storageKey }: EditorLayoutProps) => {
  const project = useEditorStore((state) => state.project);
  const execute = useEditorStore((state) => state.execute);
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);
  const canUndo = useEditorStore((state) => state.canUndo);
  const canRedo = useEditorStore((state) => state.canRedo);
  const commandRevision = useEditorStore((state) => state.revision);
  const setSelection = useEditorStore((state) => state.setSelection);
  const [activeCompositionId, setActiveCompositionId] = useState(
    project.compositions[0]?.id ?? "",
  );
  const [exportOpen, setExportOpen] = useState(false);
  const composition =
    project.compositions.find(({ id }) => id === activeCompositionId) ??
    project.compositions[0];
  const [selectedSceneId, setSelectedSceneId] = useState(
    composition?.sceneIds[0] ?? "",
  );
  const autosave = useLocalAutosave(project, commandRevision, storageKey);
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
        saveStatus={autosave.status}
        onOpenExport={() => {
          setExportOpen(true);
        }}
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
      <ConflictState
        status={autosave.status}
        reloadRemote={autosave.reloadRemote}
        saveCopy={autosave.saveCopy}
      />
      {exportOpen ? (
        <ExportDialog
          project={project}
          compositionId={composition.id}
          frame={playback.frame}
          onClose={() => {
            setExportOpen(false);
          }}
          onQueueVideo={(preset) => queueVideo(project, composition.id, preset)}
          onCancelVideo={cancelVideo}
          loadJob={loadRenderJob}
        />
      ) : null}
    </div>
  );
};
