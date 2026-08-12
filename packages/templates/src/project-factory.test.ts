import { ProjectSchema } from "@scenesvg/schema";
import { describe, expect, it } from "vitest";

import {
  createTemplateProject,
  type BrandPreset,
  type CompositionRatio,
  type NarrationMode,
} from "./project-factory.js";

const cases: readonly [CompositionRatio, BrandPreset, NarrationMode][] = [
  ["9:16", "midnight", "voiceover"],
  ["16:9", "paper", "none"],
  ["1:1", "cobalt", "presenter"],
];

describe("createTemplateProject", () => {
  it.each(cases)(
    "creates a valid %s project with %s and %s",
    (ratio, brandPreset, narrationMode) => {
      const project = createTemplateProject({
        script:
          "结构化视频从一份可信脚本开始。每一个场景都保持可编辑、可验证并且能够稳定导出。",
        useCase: "产品讲解",
        ratio,
        durationSeconds: 300,
        narrationMode,
        style: "editorial",
        brandPreset,
      });

      expect(ProjectSchema.safeParse(project).success).toBe(true);
      expect(project.compositions).toHaveLength(3);
      expect(project.compositions[0]?.id).toContain(ratio.replace(":", "x"));
      expect(project.scenes[0]?.durationFrames).toBe(9_000);
      expect(project.layoutOverrides?.length).toBeGreaterThan(0);
    },
  );

  it("uses the first thought as a bounded deterministic title", () => {
    const input = {
      script:
        "这是用于标题的第一句话，而且长度会被稳定限制在项目允许的范围之内以避免布局漂移。第二句话不应进入标题。",
      useCase: "知识科普",
      ratio: "9:16" as const,
      durationSeconds: 30,
      narrationMode: "voiceover" as const,
      style: "bold" as const,
      brandPreset: "midnight" as const,
    };
    const first = createTemplateProject(input);
    const second = createTemplateProject(input);
    expect(first.id).toBe(second.id);
    expect(first.seed).toBe(second.seed);
    expect(first.title.length).toBeLessThanOrEqual(48);
    expect(first.title).not.toContain("第二句话");
  });

  it("rejects an empty source after applying the safe title fallback", () => {
    expect(() =>
      createTemplateProject({
        script: " ",
        useCase: "产品讲解",
        ratio: "9:16",
        durationSeconds: 30,
        narrationMode: "none",
        style: "minimal",
        brandPreset: "paper",
      }),
    ).toThrow();
  });
});
