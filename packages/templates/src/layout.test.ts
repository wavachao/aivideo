import { describe, expect, it } from "vitest";

import { fitText, safeRect, split, stack } from "./index.js";
import type { LayoutError } from "./index.js";

const compositions = [
  { label: "portrait", width: 1080, height: 1920 },
  { label: "landscape", width: 1920, height: 1080 },
  { label: "square", width: 1080, height: 1080 },
] as const;

describe("responsive layout primitives", () => {
  it.each(compositions)(
    "keeps $label content inside a positive safe area",
    (composition) => {
      const safe = safeRect(composition);
      expect(safe.x).toBeGreaterThan(0);
      expect(safe.y).toBeGreaterThan(0);
      expect(safe.x + safe.width).toBeLessThan(composition.width);
      expect(safe.y + safe.height).toBeLessThan(composition.height);
    },
  );

  it("stacks equal cells and splits a region without overlap", () => {
    const area = { x: 100, y: 80, width: 900, height: 600 };
    const cells = stack(area, 3, 24);
    expect(cells).toHaveLength(3);
    expect(cells[0]?.height).toBe(cells[2]?.height);
    expect((cells[0]?.y ?? 0) + (cells[0]?.height ?? 0)).toBeLessThan(
      cells[1]?.y ?? 0,
    );
    const halves = split(area, 0.4, 32);
    expect(halves.leading.x + halves.leading.width).toBeLessThan(
      halves.trailing.x,
    );
    expect(halves.trailing.x + halves.trailing.width).toBeLessThanOrEqual(
      area.x + area.width,
    );
  });

  it("fits readable text or declares overflow at the minimum size", () => {
    const fitted = fitText({
      text: "A concise title",
      maxWidth: 600,
      maxHeight: 180,
      preferredSize: 80,
      minSize: 32,
      lineHeight: 1.1,
    });
    expect(fitted.overflow).toBe(false);
    expect(fitted.fontSize).toBeGreaterThanOrEqual(32);

    const overflow = fitText({
      text: "x".repeat(2_000),
      maxWidth: 120,
      maxHeight: 40,
      preferredSize: 48,
      minSize: 24,
      lineHeight: 1.2,
    });
    expect(overflow).toMatchObject({ overflow: true, fontSize: 24 });
  });

  it("rejects invalid layout arguments", () => {
    expect(() => stack({ x: 0, y: 0, width: 100, height: 100 }, 0, 10)).toThrow(
      expect.objectContaining<Partial<LayoutError>>({
        code: "INVALID_LAYOUT_ARGUMENT",
      }),
    );
    expect(() => split({ x: 0, y: 0, width: 100, height: 100 }, 1, 10)).toThrow(
      expect.objectContaining<Partial<LayoutError>>({
        code: "INVALID_LAYOUT_ARGUMENT",
      }),
    );
  });
});
