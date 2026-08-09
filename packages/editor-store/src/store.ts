import type { Project } from "@scenesvg/schema";
import { createStore, type StoreApi } from "zustand/vanilla";

import { CommandHistory, type EditorCommand } from "./history.js";

export interface EditorStore {
  readonly project: Project;
  readonly selection: ReadonlySet<string>;
  readonly isDirty: boolean;
  readonly revision: number;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly execute: (command: EditorCommand) => void;
  readonly undo: () => void;
  readonly redo: () => void;
  readonly setSelection: (selection: ReadonlySet<string>) => void;
}

export type EditorStoreApi = StoreApi<EditorStore>;

export const createEditorStore = (initialProject: Project): EditorStoreApi => {
  const history = new CommandHistory();
  return createStore<EditorStore>()((set, get) => ({
    project: initialProject,
    selection: new Set(),
    isDirty: false,
    revision: 0,
    canUndo: false,
    canRedo: false,
    execute: (command) => {
      const current = get();
      const project = history.execute(current.project, command);
      set({
        project,
        isDirty: project !== initialProject,
        revision: current.revision + 1,
        canUndo: history.canUndo,
        canRedo: history.canRedo,
      });
    },
    undo: () => {
      if (!history.canUndo) return;
      const current = get();
      const project = history.undo(current.project);
      set({
        project,
        isDirty: project !== initialProject,
        revision: current.revision + 1,
        canUndo: history.canUndo,
        canRedo: history.canRedo,
      });
    },
    redo: () => {
      if (!history.canRedo) return;
      const current = get();
      const project = history.redo(current.project);
      set({
        project,
        isDirty: project !== initialProject,
        revision: current.revision + 1,
        canUndo: history.canUndo,
        canRedo: history.canRedo,
      });
    },
    setSelection: (selection) => {
      set({ selection: new Set(selection) });
    },
  }));
};
