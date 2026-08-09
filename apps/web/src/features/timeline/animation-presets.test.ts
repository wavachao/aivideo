import { describe, expect, it } from "vitest";

import { animationPresetIds, createPresetTracks } from "./animation-presets.js";

describe("animation presets", () => {
  it("converts every public preset into deterministic frame tracks", () => {
    expect(animationPresetIds).toEqual([
      "fade",
      "slide",
      "pop",
      "scale",
      "wipe",
      "draw",
      "count-up",
      "stagger",
      "pulse",
      "emphasis",
      "follow-path",
    ]);
    for (const preset of animationPresetIds) {
      const first = createPresetTracks(preset, [{ id: "a", x: 10, y: 20 }], 4);
      expect(first).toEqual(
        createPresetTracks(preset, [{ id: "a", x: 10, y: 20 }], 4),
      );
      expect(first[0]?.tracks[0]?.keyframes[0]?.frame).toBe(4);
    }
  });

  it("stagger uses explicit order and frame gap", () => {
    const result = createPresetTracks(
      "stagger",
      [
        { id: "b", x: 0, y: 0 },
        { id: "a", x: 0, y: 0 },
      ],
      3,
      5,
    );
    expect(result.map(({ nodeId }) => nodeId)).toEqual(["b", "a"]);
    expect(result.map(({ tracks }) => tracks[0]?.keyframes[0]?.frame)).toEqual([
      3, 8,
    ]);
  });
});
