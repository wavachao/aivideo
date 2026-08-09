import { ProjectSchema } from "@scenesvg/schema";
import { describe, expect, it } from "vitest";

import {
  createLocalProject,
  type BrandPreset,
  type CompositionRatio,
} from "./create-local-project.js";

const createInput = (ratio: CompositionRatio, brandPreset: BrandPreset) => ({
  script: "用确定性的场景结构，把同一段内容稳定地变成多个视频比例。".repeat(2),
  useCase: "知识科普",
  ratio,
  durationSeconds: 30,
  narrationMode: "none" as const,
  style: "minimal" as const,
  brandPreset,
});

describe("createLocalProject", () => {
  it.each([
    ["9:16", "midnight", 1080, 1920, "#7C5CFFFF"],
    ["16:9", "paper", 1920, 1080, "#DB4B2CFF"],
    ["1:1", "cobalt", 1080, 1080, "#2ED3FFFF"],
  ] as const)(
    "creates a valid %s project",
    (ratio, brand, width, height, accent) => {
      const project = createLocalProject(createInput(ratio, brand));
      expect(ProjectSchema.safeParse(project).success).toBe(true);
      expect(project.compositions[0]).toMatchObject({ width, height });
      expect(project.brand.colors.accent).toBe(accent);
      expect(project.scenes[0]?.nodes.length).toBeGreaterThan(0);
      expect(project.sourceFacts[0]?.text).toBe(
        createInput(ratio, brand).script,
      );
    },
  );

  it("is deterministic for identical inputs", () => {
    const input = createInput("9:16", "midnight");
    expect(createLocalProject(input)).toEqual(createLocalProject(input));
  });
});
