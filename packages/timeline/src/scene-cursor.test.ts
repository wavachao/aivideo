import { createMinimalProject } from "@scenesvg/test-fixtures";
import { describe, expect, it } from "vitest";

import { sceneAtFrame, TimelineEvaluationError } from "./index.js";

describe("sceneAtFrame", () => {
  it.each([
    [0, "scene-1", 0, 0],
    [19, "scene-1", 19, 0],
    [20, "scene-2", 0, 20],
    [49, "scene-2", 29, 20],
  ])(
    "selects scene at composition frame %s",
    (frame, sceneId, localFrame, startFrame) => {
      const cursor = sceneAtFrame(
        createMinimalProject(),
        "composition-1",
        frame,
      );
      expect(cursor).toMatchObject({ sceneId, localFrame, startFrame });
    },
  );

  it.each([-1, 50])("rejects out-of-range frame %s", (frame) => {
    expect(() =>
      sceneAtFrame(createMinimalProject(), "composition-1", frame),
    ).toThrow(expect.objectContaining({ code: "FRAME_OUT_OF_RANGE" }));
  });

  it("rejects fractional frames", () => {
    expect(() =>
      sceneAtFrame(createMinimalProject(), "composition-1", 1.5),
    ).toThrow(expect.objectContaining({ code: "FRAME_OUT_OF_RANGE" }));
  });

  it("rejects a composition that references a missing scene", () => {
    const project = createMinimalProject();
    project.compositions[0]?.sceneIds.push("scene-missing");
    expect(() => sceneAtFrame(project, "composition-1", 0)).toThrow(
      expect.objectContaining({ code: "SCENE_NOT_FOUND" }),
    );
  });

  it("rejects a composition with no scenes", () => {
    const project = createMinimalProject();
    const composition = project.compositions[0];
    if (composition === undefined) {
      throw new Error("Timeline fixture requires a composition.");
    }
    composition.sceneIds.splice(0);
    expect(() => sceneAtFrame(project, "composition-1", 0)).toThrow(
      expect.objectContaining({ code: "FRAME_OUT_OF_RANGE" }),
    );
  });

  it("rejects an unknown composition with a stable code", () => {
    try {
      sceneAtFrame(createMinimalProject(), "missing-composition", 0);
      throw new Error("Expected scene lookup to fail.");
    } catch (error: unknown) {
      expect(error).toBeInstanceOf(TimelineEvaluationError);
      expect((error as TimelineEvaluationError).code).toBe(
        "COMPOSITION_NOT_FOUND",
      );
    }
  });
});
