import type { AnimationTrack } from "@scenesvg/schema";
import { describe, expect, it } from "vitest";

import { interpolateTrack } from "./index.js";

const scalarTrack = (overrides: Partial<AnimationTrack> = {}): AnimationTrack =>
  ({
    property: "opacity",
    keyframes: [
      { frame: 10, value: 0 },
      { frame: 20, value: 100 },
    ],
    ...overrides,
  }) as AnimationTrack;

describe("interpolateTrack", () => {
  it.each([
    [0, 0],
    [10, 0],
    [15, 50],
    [20, 100],
    [30, 100],
  ])("interpolates and clamps scalar frame %s", (frame, expected) => {
    expect(interpolateTrack(scalarTrack(), frame)).toBe(expected);
  });

  it("interpolates vector values", () => {
    const track: AnimationTrack = {
      property: "position",
      keyframes: [
        { frame: 0, value: [0, 10] },
        { frame: 10, value: [10, 30] },
      ],
    };
    expect(interpolateTrack(track, 5)).toEqual([5, 20]);
  });

  it("interpolates RGBA bytes with deterministic rounding", () => {
    const track: AnimationTrack = {
      property: "fill",
      keyframes: [
        { frame: 0, value: "#00000000" },
        { frame: 10, value: "#FFFFFFFF" },
      ],
    };
    expect(interpolateTrack(track, 5)).toBe("#80808080");
  });

  it("applies easing from the leading keyframe", () => {
    const track = scalarTrack({
      keyframes: [
        { frame: 0, value: 0, easing: "ease-in" },
        { frame: 10, value: 100 },
      ],
    });
    expect(interpolateTrack(track, 5)).toBe(25);
  });

  it("keeps an unchanged brand color token", () => {
    const track: AnimationTrack = {
      property: "fill",
      keyframes: [
        { frame: 0, value: "brand.colors.accent" },
        { frame: 10, value: "brand.colors.accent" },
      ],
    };
    expect(interpolateTrack(track, 5)).toBe("brand.colors.accent");
  });

  it.each([
    [
      "different color tokens",
      [
        { frame: 0, value: "brand.colors.accent" },
        { frame: 10, value: "brand.colors.warning" },
      ],
    ],
    [
      "mismatched value kinds",
      [
        { frame: 0, value: 0 },
        { frame: 10, value: [1, 2] },
      ],
    ],
    ["an empty keyframe list", []],
  ] as const)("rejects %s with a stable code", (_label, keyframes) => {
    const invalid = {
      property: "opacity",
      keyframes,
    } as unknown as AnimationTrack;
    expect(() => interpolateTrack(invalid, 5)).toThrow(
      expect.objectContaining({ code: "INTERPOLATION_VALUE_MISMATCH" }),
    );
  });

  it("holds a keyframe until the next keyframe", () => {
    expect(
      interpolateTrack(
        scalarTrack({
          keyframes: [
            { frame: 0, value: 1, hold: true },
            { frame: 10, value: 2 },
          ],
        }),
        9,
      ),
    ).toBe(1);
  });

  it("uses the last value for a zero-duration transition", () => {
    const track = scalarTrack({
      keyframes: [
        { frame: 5, value: 0 },
        { frame: 5, value: 1 },
      ],
    });
    expect(interpolateTrack(track, 4)).toBe(0);
    expect(interpolateTrack(track, 5)).toBe(1);
    expect(interpolateTrack(track, 6)).toBe(1);
  });
});
