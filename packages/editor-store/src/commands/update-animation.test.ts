import { createMinimalProject } from "@scenesvg/test-fixtures";
import { describe, expect, it } from "vitest";

import {
  DuplicateAnimationCommand,
  RemoveAnimationCommand,
  SetNodeAnimationsCommand,
  UpdateAnimationTrackCommand,
} from "../index.js";

const fade = {
  id: "fade-1",
  preset: "fade",
  property: "opacity" as const,
  keyframes: [
    { frame: 0, value: 0 },
    { frame: 12, value: 1 },
  ],
};

describe("animation commands", () => {
  it("sets, updates, duplicates, removes, and inverts animation tracks", () => {
    const before = createMinimalProject();
    const set = new SetNodeAnimationsCommand("rect-1", [fade]);
    const animated = set.apply(before);
    expect(animated.scenes[0]?.nodes[0]?.animations).toEqual([fade]);
    const moved = new UpdateAnimationTrackCommand("rect-1", 0, {
      ...fade,
      keyframes: [
        { frame: 5, value: 0 },
        { frame: 20, value: 1 },
      ],
    }).apply(animated);
    const duplicated = new DuplicateAnimationCommand(
      "rect-1",
      0,
      "fade-2",
    ).apply(moved);
    expect(duplicated.scenes[0]?.nodes[0]?.animations).toHaveLength(2);
    const removed = new RemoveAnimationCommand("rect-1", 0).apply(duplicated);
    expect(removed.scenes[0]?.nodes[0]?.animations[0]?.id).toBe("fade-2");
    expect(set.invert(before).apply(animated)).toEqual(before);
  });

  it("rejects an unknown track index", () => {
    expect(() =>
      new RemoveAnimationCommand("rect-1", 0).apply(createMinimalProject()),
    ).toThrow(expect.objectContaining({ code: "ANIMATION_NOT_FOUND" }));
  });
});
