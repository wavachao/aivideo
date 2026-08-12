import { validatePatchScope } from "../../packages/ai-core/dist/index.js";
import { createMinimalProject } from "../../packages/test-fixtures/dist/index.js";
import { describe, expect, it } from "vitest";

describe("AI patch security boundaries", () => {
  it.each([
    ["stale revision", 99, ["rect-1"], "/scenes/0/nodes/0/props/x"],
    ["target escape", 0, ["text-1"], "/scenes/0/nodes/0/props/x"],
    ["root tamper", 0, ["rect-1"], "/brand/colors/background"],
  ])("rejects %s", (_name, baseRevision, targetIds, path) => {
    const project = createMinimalProject();
    expect(() =>
      validatePatchScope({
        project,
        baseRevision: project.revision,
        allowedTargetIds: new Set(["rect-1"]),
        patch: {
          baseRevision,
          targetIds,
          reason: "Synthetic attack",
          expectedVisualChange: "None",
          warnings: [],
          operations: [{ op: "replace", path, value: 10 }],
        },
      }),
    ).toThrow();
  });
});
