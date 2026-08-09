import { createMinimalProject } from "@scenesvg/test-fixtures";
import { NodeSchema, type Project } from "@scenesvg/schema";
import { describe, expect, it } from "vitest";

import {
  BatchCommand,
  DeleteNodeCommand,
  DuplicateNodeCommand,
  MoveNodeLayerCommand,
  ReorderScenesCommand,
  SetNodeFlagsCommand,
  SetSceneDurationCommand,
  UpdateNodeCommand,
} from "../index.js";
import type { EditorStoreError } from "../index.js";

const moveRect = (x: number) =>
  new UpdateNodeCommand("rect-1", (node) =>
    NodeSchema.parse({ ...node, props: { ...node.props, x } }),
  );

const createTwoNodeSceneProject = (): Project => {
  const project = createMinimalProject();
  const first = project.scenes[0];
  const second = project.scenes[1];
  if (first === undefined || second?.nodes[0] === undefined)
    throw new Error("Fixture invalid");
  return {
    ...project,
    scenes: [
      { ...first, nodes: [...first.nodes, second.nodes[0]] },
      { ...second, nodes: [] },
    ],
  };
};

describe("editor commands", () => {
  it("updates a node immutably and can invert the change", () => {
    const before = createMinimalProject();
    const command = moveRect(420);
    const after = command.apply(before);
    expect(after).not.toBe(before);
    expect(after.scenes[0]?.nodes[0]?.props.x).toBe(420);
    expect(before.scenes[0]?.nodes[0]?.props.x).toBe(100);
    expect(command.invert(before).apply(after)).toEqual(before);
  });

  it("rejects unknown and locked nodes with stable error codes", () => {
    expect(() =>
      moveRect(1).apply({ ...createMinimalProject(), scenes: [] }),
    ).toThrow(
      expect.objectContaining<Partial<EditorStoreError>>({
        code: "NODE_NOT_FOUND",
      }),
    );
    const project = createMinimalProject();
    const scene = project.scenes[0];
    const node = scene?.nodes[0];
    if (scene === undefined || node === undefined)
      throw new Error("Fixture invalid");
    const locked = {
      ...project,
      scenes: [
        { ...scene, nodes: [{ ...node, locked: true }] },
        ...project.scenes.slice(1),
      ],
    };
    expect(() => moveRect(1).apply(locked)).toThrow(
      expect.objectContaining<Partial<EditorStoreError>>({
        code: "NODE_LOCKED",
      }),
    );
  });

  it("reorders scenes and resizes a scene", () => {
    const project = createMinimalProject();
    const command = new ReorderScenesCommand(["scene-2", "scene-1"]);
    const reordered = command.apply(project);
    expect(reordered.scenes.map(({ id }) => id)).toEqual([
      "scene-2",
      "scene-1",
    ]);
    expect(reordered.compositions[0]?.sceneIds).toEqual(["scene-2", "scene-1"]);
    const resized = new SetSceneDurationCommand("scene-1", 45).apply(reordered);
    expect(
      resized.scenes.find(({ id }) => id === "scene-1")?.durationFrames,
    ).toBe(45);
    expect(command.invert(project).apply(reordered)).toEqual(project);
    expect(
      new SetSceneDurationCommand("scene-1", 45).invert(project).apply(resized),
    ).toEqual(reordered);
  });

  it.each([
    [["scene-1"], "SCENE_ORDER_INVALID"],
    [["scene-1", "scene-1"], "SCENE_ORDER_INVALID"],
    [["scene-1", "unknown"], "SCENE_ORDER_INVALID"],
  ] as const)("rejects an invalid scene order", (sceneIds, code) => {
    expect(() =>
      new ReorderScenesCommand(sceneIds).apply(createMinimalProject()),
    ).toThrow(expect.objectContaining<Partial<EditorStoreError>>({ code }));
  });

  it.each([
    ["scene-1", 0, "SCENE_DURATION_INVALID"],
    ["scene-1", 1.5, "SCENE_DURATION_INVALID"],
    ["unknown", 10, "SCENE_NOT_FOUND"],
  ] as const)(
    "rejects an invalid scene duration",
    (sceneId, duration, code) => {
      expect(() =>
        new SetSceneDurationCommand(sceneId, duration).apply(
          createMinimalProject(),
        ),
      ).toThrow(expect.objectContaining<Partial<EditorStoreError>>({ code }));
    },
  );

  it("restores a node even when the update locked it", () => {
    const before = createMinimalProject();
    const command = new UpdateNodeCommand("rect-1", (node) => ({
      ...node,
      locked: true,
    }));
    const after = command.apply(before);
    const inverse = command.invert(before);
    expect(inverse.apply(after)).toEqual(before);
    expect(inverse.invert(after).apply(before)).toEqual(after);
  });

  it("applies and inverts a batch atomically", () => {
    const project = createMinimalProject();
    const batch = new BatchCommand("Move and resize", [
      moveRect(250),
      new SetSceneDurationCommand("scene-1", 60),
    ]);
    const after = batch.apply(project);
    expect(after.scenes[0]).toMatchObject({
      durationFrames: 60,
      nodes: [{ props: { x: 250 } }],
    });
    expect(batch.invert(project).apply(after)).toEqual(project);
  });

  it("moves a node layer and restores the exact project", () => {
    const before = createTwoNodeSceneProject();
    const command = new MoveNodeLayerCommand("scene-1", "rect-1", 1);
    const after = command.apply(before);
    expect(after.scenes[0]?.nodes.map(({ id }) => id)).toEqual([
      "text-1",
      "rect-1",
    ]);
    expect(command.invert(before).apply(after)).toEqual(before);
  });

  it("sets node flags, including unlocking a locked node", () => {
    const before = createMinimalProject();
    const locked = new SetNodeFlagsCommand("rect-1", { locked: true }).apply(
      before,
    );
    expect(locked.scenes[0]?.nodes[0]?.locked).toBe(true);
    const unlocked = new SetNodeFlagsCommand("rect-1", {
      locked: false,
      hidden: true,
    }).apply(locked);
    expect(unlocked.scenes[0]?.nodes[0]).toMatchObject({
      locked: false,
      hidden: true,
    });
  });

  it("duplicates and deletes nodes with reversible commands", () => {
    const before = createTwoNodeSceneProject();
    const duplicate = new DuplicateNodeCommand("scene-1", "rect-1", "copy-1");
    const copied = duplicate.apply(before);
    expect(copied.scenes[0]?.nodes.map(({ id }) => id)).toEqual([
      "rect-1",
      "copy-1",
      "text-1",
    ]);
    expect(duplicate.invert(before).apply(copied)).toEqual(before);
    const remove = new DeleteNodeCommand("scene-1", "copy-1");
    const deleted = remove.apply(copied);
    expect(deleted.scenes[0]?.nodes.map(({ id }) => id)).toEqual([
      "rect-1",
      "text-1",
    ]);
    expect(remove.invert(copied).apply(deleted)).toEqual(copied);
  });

  it("rejects invalid or locked node actions with stable codes", () => {
    const project = createTwoNodeSceneProject();
    const first = project.scenes[0];
    if (first === undefined) throw new Error("Fixture invalid");
    const locked: Project = {
      ...project,
      scenes: [
        {
          ...first,
          nodes: first.nodes.map((node) =>
            node.id === "rect-1" ? { ...node, locked: true } : node,
          ),
        },
        ...project.scenes.slice(1),
      ],
    };
    const cases = [
      [
        new MoveNodeLayerCommand("unknown", "rect-1", 1),
        project,
        "SCENE_NOT_FOUND",
      ],
      [
        new MoveNodeLayerCommand("scene-1", "unknown", 1),
        project,
        "NODE_NOT_FOUND",
      ],
      [new MoveNodeLayerCommand("scene-1", "rect-1", 1), locked, "NODE_LOCKED"],
      [
        new SetNodeFlagsCommand("unknown", { hidden: true }),
        project,
        "NODE_NOT_FOUND",
      ],
      [
        new DuplicateNodeCommand("scene-1", "rect-1", "text-1"),
        project,
        "NODE_ID_CONFLICT",
      ],
      [
        new DuplicateNodeCommand("scene-1", "rect-1", "copy-1"),
        locked,
        "NODE_LOCKED",
      ],
      [new DeleteNodeCommand("scene-1", "rect-1"), locked, "NODE_LOCKED"],
      [new DeleteNodeCommand("scene-1", "unknown"), project, "NODE_NOT_FOUND"],
    ] as const;
    for (const [command, input, code] of cases) {
      expect(() => command.apply(input)).toThrow(
        expect.objectContaining<Partial<EditorStoreError>>({ code }),
      );
    }
  });

  it("treats a layer boundary move as a no-op", () => {
    const project = createTwoNodeSceneProject();
    const command = new MoveNodeLayerCommand("scene-1", "rect-1", -1);
    expect(command.apply(project)).toBe(project);
    expect(
      new MoveNodeLayerCommand("scene-1", "text-1", 1).apply(project),
    ).toBe(project);
    expect(command.invert(project).invert(project).apply(project)).toBe(
      project,
    );
  });

  it("duplicates chart series with globally unique deterministic ids", () => {
    const project = createMinimalProject();
    const first = project.scenes[0];
    if (first === undefined) throw new Error("Fixture invalid");
    const chart = NodeSchema.parse({
      id: "chart-1",
      type: "chart",
      animations: [],
      props: {
        x: 0,
        y: 0,
        rotation: 0,
        opacity: 1,
        width: 400,
        height: 300,
        chartType: "bar",
        labels: ["A"],
        series: [
          { id: "series-1", label: "One", values: [1], color: "#112233FF" },
        ],
        showLegend: true,
      },
    });
    const chartProject: Project = {
      ...project,
      scenes: [{ ...first, nodes: [chart] }, ...project.scenes.slice(1)],
    };
    const copied = new DuplicateNodeCommand(
      "scene-1",
      "chart-1",
      "copy-1",
    ).apply(chartProject);
    expect(copied.scenes[0]?.nodes[1]).toMatchObject({
      id: "copy-1",
      props: { series: [{ id: "copy-1-series-1" }] },
    });
  });
});
