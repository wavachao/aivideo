import { describe, expect, it } from "vitest";

import { evaluateEasing } from "./easing.js";

describe("evaluateEasing", () => {
  it.each([0, 0.25, 0.5, 0.75, 1])(
    "keeps linear progress %s exact",
    (progress) => {
      expect(evaluateEasing("linear", progress)).toBe(progress);
    },
  );

  it("evaluates a symmetric cubic bezier deterministically", () => {
    const easing = {
      type: "cubic-bezier",
      x1: 0.42,
      y1: 0,
      x2: 0.58,
      y2: 1,
    } as const;
    expect(evaluateEasing(easing, 0)).toBe(0);
    expect(evaluateEasing(easing, 0.5)).toBeCloseTo(0.5, 8);
    expect(evaluateEasing(easing, 1)).toBe(1);
  });

  it("solves an asymmetric cubic bezier and clamps input progress", () => {
    const easing = {
      type: "cubic-bezier",
      x1: 0.1,
      y1: 0.8,
      x2: 0.9,
      y2: 0.2,
    } as const;
    expect(evaluateEasing(easing, 0.25)).toBeCloseTo(0.422_219_516_5, 8);
    expect(evaluateEasing(easing, -1)).toBe(0);
    expect(evaluateEasing(easing, 2)).toBe(1);
  });

  it("uses both halves of ease-in-out", () => {
    expect(evaluateEasing("ease-in-out", 0.25)).toBe(0.125);
    expect(evaluateEasing("ease-in-out", 0.75)).toBe(0.875);
  });

  it.each(["ease-in", "ease-out", "ease-in-out", "spring-soft"] as const)(
    "returns finite endpoint-normalized progress for %s",
    (easing) => {
      expect(evaluateEasing(easing, 0)).toBe(0);
      expect(evaluateEasing(easing, 1)).toBe(1);
      expect(Number.isFinite(evaluateEasing(easing, 0.375))).toBe(true);
    },
  );
});
