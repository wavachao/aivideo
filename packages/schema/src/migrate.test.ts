import { describe, expect, it } from "vitest";

import { migrateProject, SceneSvgValidationError } from "./index.js";

const project = () => ({
  schemaVersion: 1,
  id: "project-1",
  title: "Migration fixture",
  revision: 1,
  fps: 30,
  brand: {
    colors: {
      background: "#FFFFFFFF",
      surface: "#EEEEEEFF",
      textPrimary: "#111111FF",
      textSecondary: "#555555FF",
      accent: "#0055FFFF",
      positive: "#008844FF",
      warning: "#CC7700FF",
    },
    fonts: { display: "Inter", body: "Inter", numeric: "Inter" },
    radius: 8,
  },
  compositions: [
    { id: "composition-1", width: 1080, height: 1920, sceneIds: ["scene-1"] },
  ],
  scenes: [
    {
      id: "scene-1",
      purpose: "Hook",
      templateId: "hook-title",
      durationFrames: 60,
      nodes: [],
    },
  ],
  assets: [],
  sourceFacts: [],
});

describe("migrateProject", () => {
  it("accepts version 1 and returns a deep clone", () => {
    const input = project();
    const migrated = migrateProject(input);

    expect(migrated).toEqual(input);
    expect(migrated).not.toBe(input);
    expect(migrated.scenes).not.toBe(input.scenes);
  });

  it("rejects an unknown higher schema version with a stable code", () => {
    const input = { ...project(), schemaVersion: 2 };

    try {
      migrateProject(input);
      throw new Error("Expected migration to fail");
    } catch (error: unknown) {
      expect(error).toBeInstanceOf(SceneSvgValidationError);
      expect((error as SceneSvgValidationError).code).toBe(
        "SCHEMA_VERSION_UNSUPPORTED",
      );
      expect(String(error)).not.toContain(input.title);
    }
  });

  it.each([undefined, null, {}, { title: "missing version" }])(
    "rejects input without a supported schema marker",
    (input) => {
      expect(() => migrateProject(input)).toThrow(/VALIDATION_FAILED/);
    },
  );
});
