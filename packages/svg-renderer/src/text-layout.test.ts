import { describe, expect, it } from "vitest";

import { wrapTextLines } from "./text-layout.js";

describe("wrapTextLines", () => {
  it("wraps Latin text at word boundaries", () => {
    expect(wrapTextLines("Reduced motion preview", 20, 170)).toEqual([
      "Reduced motion",
      "preview",
    ]);
  });

  it("wraps unspaced CJK text by character without losing content", () => {
    const lines = wrapTextLines("结构化场景需要稳定换行", 20, 80);
    expect(lines.join("")).toBe("结构化场景需要稳定换行");
    expect(lines.every((line) => line.length <= 4)).toBe(true);
  });

  it("preserves explicit line breaks and trims wrapping whitespace", () => {
    expect(wrapTextLines("First line\n  Second line", 20, 240)).toEqual([
      "First line",
      "Second line",
    ]);
  });

  it("splits a single oversized token without losing content", () => {
    const lines = wrapTextLines("Supercalifragilistic", 20, 70);
    expect(lines.join("")).toBe("Supercalifragilistic");
    expect(lines.length).toBeGreaterThan(1);
  });

  it("keeps a composed emoji together while wrapping an oversized token", () => {
    const family = "👨‍👩‍👧‍👦";
    expect(wrapTextLines(`${family}X`, 20, 15)).toEqual([family, "X"]);
  });
});
