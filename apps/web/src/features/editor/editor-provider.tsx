import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import type { Project } from "@scenesvg/schema";
import {
  createEditorStore,
  type EditorStore,
  type EditorStoreApi,
} from "@scenesvg/editor-store";
import { useStore } from "zustand";

const EditorContext = createContext<EditorStoreApi | undefined>(undefined);

interface EditorProviderProps {
  readonly project: Project;
  readonly children: ReactNode;
}

const isNativeEditor = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
  );
};

const bindHistoryShortcuts = (store: EditorStoreApi) => {
  const keydown = (event: KeyboardEvent) => {
    if (isNativeEditor(event.target) || !(event.metaKey || event.ctrlKey))
      return;
    if (event.key.toLowerCase() !== "z") return;
    event.preventDefault();
    if (event.shiftKey) store.getState().redo();
    else store.getState().undo();
  };
  window.addEventListener("keydown", keydown);
  return () => {
    window.removeEventListener("keydown", keydown);
  };
};

export const EditorProvider = ({ project, children }: EditorProviderProps) => {
  const storeRef = useRef<EditorStoreApi | undefined>(undefined);
  const store = storeRef.current ?? createEditorStore(project);
  storeRef.current = store;
  useEffect(() => bindHistoryShortcuts(store), [store]);
  return (
    <EditorContext.Provider value={store}>{children}</EditorContext.Provider>
  );
};

export const useEditorStore = <Selected,>(
  selector: (store: EditorStore) => Selected,
): Selected => {
  const store = useContext(EditorContext);
  if (store === undefined) {
    throw new Error("[EDITOR_PROVIDER_MISSING] EditorProvider is required.");
  }
  return useStore(store, selector);
};
