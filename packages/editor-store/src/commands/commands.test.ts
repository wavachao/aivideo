import { createMinimalProject } from "@scenesvg/test-fixtures";
import { NodeSchema } from "@scenesvg/schema";
import { describe, expect, it } from "vitest";

import {
  BatchCommand,
  ReorderScenesCommand,
  SetSceneDurationCommand,
  UpdateNodeCommand,
} from "../index.js";
import type { EditorStoreError } from "../index.js";

const moveRect = (x: number) =>
  new UpdateNodeCommand("rect-1", (node) =>
    NodeSchema.parse({ ...node, props: { ...node.props, x } }),
  );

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
});
