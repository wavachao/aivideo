import { describe, expect, it } from "vitest";

import { createPointerTransform } from "./pointer-transform.js";

describe("createPointerTransform", () => {
  it("converts viewport movement into composition coordinates", () => {
    expect(
      createPointerTransform({
        nodeIds: ["node-a", "node-b"],
        start: { x: 100, y: 80 },
        end: { x: 145, y: 110 },
        pixelsPerUnit: 0.5,
      }),
    ).toEqual({
      nodeIds: ["node-a", "node-b"],
      from: { x: 100, y: 80 },
      to: { x: 190, y: 140 },
    });
  });

  it.each([0, Number.NaN])("rejects an invalid scale", (pixelsPerUnit) => {
    expect(() =>
      createPointerTransform({
        nodeIds: ["node-a"],
        start: { x: 0, y: 0 },
        end: { x: 10, y: 10 },
        pixelsPerUnit,
      }),
    ).toThrow("POINTER_SCALE_INVALID");
  });
});
