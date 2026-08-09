import { createMinimalProject } from "@scenesvg/test-fixtures";
import { NodeSchema } from "@scenesvg/schema";
import { describe, expect, it } from "vitest";

import { BatchCommand, UpdateNodeCommand, createEditorStore } from "./index.js";
import type { EditorStoreError } from "./index.js";

const moveRect = (x: number) =>
  new UpdateNodeCommand("rect-1", (node) =>
    NodeSchema.parse({ ...node, props: { ...node.props, x } }),
  );

describe("createEditorStore", () => {
  it("executes, undoes, redoes, and exposes status", () => {
    const initial = createMinimalProject();
    const store = createEditorStore(initial);
    store.getState().execute(moveRect(300));
    expect(store.getState()).toMatchObject({
      isDirty: true,
      revision: 1,
      canUndo: true,
    });
    store.getState().undo();
    expect(store.getState().project).toEqual(initial);
    expect(store.getState()).toMatchObject({
      isDirty: false,
      revision: 2,
      canRedo: true,
    });
    store.getState().redo();
    expect(store.getState().project.scenes[0]?.nodes[0]?.props.x).toBe(300);
    expect(store.getState().revision).toBe(3);
  });

  it("preserves selection across history operations", () => {
    const store = createEditorStore(createMinimalProject());
    store.getState().setSelection(new Set(["rect-1"]));
    store.getState().execute(moveRect(220));
    store.getState().undo();
    store.getState().redo();
    expect(store.getState().selection).toEqual(new Set(["rect-1"]));
  });

  it("does not commit a partially failing batch", () => {
    const initial = createMinimalProject();
    const store = createEditorStore(initial);
    const batch = new BatchCommand("Invalid batch", [
      moveRect(500),
      new UpdateNodeCommand("missing", (node) => node),
    ]);
    expect(() => {
      store.getState().execute(batch);
    }).toThrow(
      expect.objectContaining<Partial<EditorStoreError>>({
        code: "NODE_NOT_FOUND",
      }),
    );
    expect(store.getState().project).toEqual(initial);
    expect(store.getState().canUndo).toBe(false);
  });

  it("ignores undo and redo when their stacks are empty", () => {
    const initial = createMinimalProject();
    const store = createEditorStore(initial);
    store.getState().undo();
    store.getState().redo();
    expect(store.getState()).toMatchObject({ project: initial, revision: 0 });
  });
});
