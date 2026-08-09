import { createMinimalProject } from "@scenesvg/test-fixtures";
import { NodeSchema } from "@scenesvg/schema";
import { describe, expect, it } from "vitest";

import { CommandHistory, UpdateNodeCommand } from "./index.js";

const renameProject = (title: string) => ({
  label: "Rename project",
  apply: (project: ReturnType<typeof createMinimalProject>) => ({
    ...project,
    title,
  }),
  invert: (before: ReturnType<typeof createMinimalProject>) =>
    renameProject(before.title),
});

describe("CommandHistory", () => {
  it("executes, undoes, and redoes exact project snapshots", () => {
    const history = new CommandHistory();
    const before = createMinimalProject();
    const after = history.execute(before, renameProject("Edited"));
    expect(after.title).toBe("Edited");
    expect(history.canUndo).toBe(true);
    expect(history.undo(after)).toEqual(before);
    expect(history.canRedo).toBe(true);
    expect(history.redo(before)).toEqual(after);
  });

  it("invalidates redo after a new command", () => {
    const history = new CommandHistory();
    const initial = createMinimalProject();
    const edited = history.execute(initial, renameProject("First"));
    const undone = history.undo(edited);
    history.execute(undone, renameProject("Second"));
    expect(history.canRedo).toBe(false);
  });

  it("leaves the project unchanged when history is empty", () => {
    const history = new CommandHistory();
    const project = createMinimalProject();
    expect(history.undo(project)).toBe(project);
    expect(history.redo(project)).toBe(project);
  });

  it("treats 100 pointer previews as one committed command", () => {
    const history = new CommandHistory();
    const initial = createMinimalProject();
    let preview = initial;
    for (let x = 101; x <= 200; x += 1) {
      preview = new UpdateNodeCommand("rect-1", (node) =>
        NodeSchema.parse({ ...node, props: { ...node.props, x } }),
      ).apply(initial);
    }
    const previewNode = preview.scenes[0]?.nodes[0];
    if (previewNode === undefined) throw new Error("Fixture invalid");
    const committed = history.execute(
      initial,
      new UpdateNodeCommand("rect-1", () => previewNode),
    );
    expect(committed.scenes[0]?.nodes[0]?.props.x).toBe(200);
    expect(history.undo(committed)).toEqual(initial);
    expect(history.canUndo).toBe(false);
  });
});
