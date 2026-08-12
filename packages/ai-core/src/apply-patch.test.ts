import type { AiPatch, AnimationTrack, Project } from "@scenesvg/schema";
import { createMinimalProject } from "@scenesvg/test-fixtures";
import { describe, expect, it } from "vitest";

import { applyPatch, PatchSecurityError, validatePatchScope } from "./index.js";

const fade: AnimationTrack = {
  id: "track-fade",
  property: "opacity",
  keyframes: [
    { frame: 0, value: 0 },
    { frame: 10, value: 1 },
  ],
};

const patch = (
  project: Project,
  targetIds: readonly string[],
  operations: AiPatch["operations"],
) =>
  validatePatchScope({
    project,
    patch: {
      id: "patch-operations",
      baseRevision: project.revision,
      targetIds: [...targetIds],
      operations,
      reason: "test",
      expectedVisualChange: "test",
      warnings: [],
    },
    allowedTargetIds: new Set(targetIds),
    baseRevision: project.revision,
  });

const operation = (
  op: "add" | "remove" | "replace",
  path: string,
  value?: unknown,
): AiPatch["operations"][number] => ({
  op,
  path,
  ...(value === undefined ? {} : { value }),
});

describe("applyPatch", () => {
  it("edits scene duration through a scene-scoped target", () => {
    const project = createMinimalProject();
    const result = applyPatch({
      project,
      patch: patch(
        project,
        ["scene-2"],
        [operation("replace", "/scenes/scene-2/durationFrames", 60)],
      ),
    });
    expect(result.scenes[1]?.durationFrames).toBe(60);
  });

  it("adds an optional property to a selected node", () => {
    const project = createMinimalProject();
    const result = applyPatch({
      project,
      patch: patch(
        project,
        ["rect-1"],
        [operation("add", "/scenes/scene-1/nodes/rect-1/props/radius", 12)],
      ),
    });
    const node = result.scenes[0]?.nodes[0];
    expect(node?.type === "rect" ? node.props.radius : undefined).toBe(12);
  });

  it("adds, replaces, and removes an animation by index", () => {
    const project = createMinimalProject();
    const added = applyPatch({
      project,
      patch: patch(
        project,
        ["text-1"],
        [operation("add", "/scenes/scene-2/nodes/text-1/animations/0", fade)],
      ),
    });
    const replacement = { ...fade, id: "track-replacement" };
    const replaced = applyPatch({
      project: added,
      patch: patch(
        added,
        ["text-1"],
        [
          operation(
            "replace",
            "/scenes/scene-2/nodes/text-1/animations/0",
            replacement,
          ),
        ],
      ),
    });
    const removed = applyPatch({
      project: replaced,
      patch: patch(
        replaced,
        ["text-1"],
        [operation("remove", "/scenes/scene-2/nodes/text-1/animations/0")],
      ),
    });

    expect(added.scenes[1]?.nodes[0]?.animations).toEqual([fade]);
    expect(replaced.scenes[1]?.nodes[0]?.animations).toEqual([replacement]);
    expect(removed.scenes[1]?.nodes[0]?.animations).toEqual([]);
  });

  it("replaces and clears the complete animation list", () => {
    const project = createMinimalProject();
    const replaced = applyPatch({
      project,
      patch: patch(
        project,
        ["text-1"],
        [
          operation("replace", "/scenes/scene-2/nodes/text-1/animations", [
            fade,
          ]),
        ],
      ),
    });
    const cleared = applyPatch({
      project: replaced,
      patch: patch(
        replaced,
        ["text-1"],
        [operation("remove", "/scenes/scene-2/nodes/text-1/animations")],
      ),
    });

    expect(replaced.scenes[1]?.nodes[0]?.animations).toEqual([fade]);
    expect(cleared.scenes[1]?.nodes[0]?.animations).toEqual([]);
  });

  it.each([
    operation("replace", "/scenes/scene-2/nodes/text-1/animations/0", fade),
    operation("remove", "/scenes/scene-2/nodes/text-1/animations/0"),
    operation("add", "/scenes/scene-2/nodes/text-1/animations/2", fade),
    operation("replace", "/scenes/scene-2/nodes/text-1/animations", "bad"),
    operation("remove", "/scenes/scene-2/nodes/text-1/props/text"),
  ])("rejects an invalid atomic operation %#", (invalid) => {
    const project = createMinimalProject();
    expect(() =>
      applyPatch({
        project,
        patch: patch(project, ["text-1"], [invalid]),
      }),
    ).toThrow(PatchSecurityError);
  });
});
