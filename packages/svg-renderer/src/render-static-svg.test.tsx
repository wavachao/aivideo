import { evaluateFrame } from "@scenesvg/timeline";
import { createMinimalProject } from "@scenesvg/test-fixtures";
import { describe, expect, it } from "vitest";

import { renderStaticSvg } from "./index.js";

describe("renderStaticSvg", () => {
  it("serializes a deterministic standalone SVG", () => {
    const value = evaluateFrame({
      project: createMinimalProject(),
      compositionId: "composition-1",
      frame: 0,
    });
    const first = renderStaticSvg(value);
    const second = renderStaticSvg(value);
    expect(first).toBe(second);
    expect(first).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    expect(first).toContain('viewBox="0 0 1080 1920"');
    expect(first).toContain('data-render-mode="export"');
    expect(first).not.toContain("data-selected");
  });
});
