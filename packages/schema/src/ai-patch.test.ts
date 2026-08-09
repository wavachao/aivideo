import { describe, expect, it } from "vitest";

import { AiPatchSchema } from "./index.js";

const patch = () => ({
  id: "patch-1",
  baseRevision: 3,
  targetIds: ["title-1"],
  operations: [
    {
      op: "replace",
      path: "/scenes/scene-1/nodes/title-1/props/text",
      value: "A shorter title",
    },
  ],
  reason: "Make the selected title concise.",
  expectedVisualChange: "The title uses fewer words.",
  warnings: [],
});

describe("AiPatchSchema", () => {
  it("parses a revision-bound, target-scoped patch", () => {
    expect(AiPatchSchema.parse(patch()).baseRevision).toBe(3);
  });

  it("requires baseRevision", () => {
    const input = patch() as Partial<ReturnType<typeof patch>>;
    delete input.baseRevision;
    expect(AiPatchSchema.safeParse(input).success).toBe(false);
  });

  it.each([
    "/schemaVersion",
    "/assets/asset-1/url",
    "/scenes/scene-1/nodes/title-1/props/onClick",
    "/scenes/scene-1/nodes/title-1/children",
  ])("rejects unsupported operation path %s", (path) => {
    const input = patch();
    const operation = input.operations.at(0);
    if (operation === undefined) {
      throw new Error("Patch fixture requires an operation.");
    }
    operation.path = path;
    expect(AiPatchSchema.safeParse(input).success).toBe(false);
  });

  it("rejects add and replace operations without a value", () => {
    const input = patch();
    input.operations = [
      {
        op: "add",
        path: "/scenes/scene-1/nodes/title-1/animations/0",
      } as (typeof input.operations)[number],
    ];
    expect(AiPatchSchema.safeParse(input).success).toBe(false);
  });

  it("rejects remove operations that carry a value", () => {
    const input = patch();
    input.operations = [
      {
        op: "remove",
        path: "/scenes/scene-1/nodes/title-1/animations/0",
        value: "untrusted",
      },
    ];
    expect(AiPatchSchema.safeParse(input).success).toBe(false);
  });

  it("accepts remove operations without a value", () => {
    const input = patch();
    input.operations = [
      {
        op: "remove",
        path: "/scenes/scene-1/nodes/title-1/animations/0",
      } as (typeof input.operations)[number],
    ];
    expect(AiPatchSchema.safeParse(input).success).toBe(true);
  });

  it("rejects duplicate target IDs", () => {
    const input = patch();
    input.targetIds = ["title-1", "title-1"];
    expect(AiPatchSchema.safeParse(input).success).toBe(false);
  });
});
