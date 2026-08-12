import { createTemplateProject } from "@scenesvg/templates";
import { describe, expect, it, vi } from "vitest";

import { captureProjectFrames } from "./capture-project-frames.js";

describe("captureProjectFrames", () => {
  it("uses the shared evaluator and SVG renderer for every project frame", async () => {
    const contents: string[] = [];
    const screenshot = vi.fn(() => Promise.resolve(undefined));
    const page = {
      setViewportSize: vi.fn(() => Promise.resolve(undefined)),
      setContent: vi.fn((content: string) => {
        contents.push(content);
        return Promise.resolve(undefined);
      }),
      locator: vi.fn(() => ({ screenshot })),
    };
    const project = createTemplateProject({
      script: "用结构化场景生成一段可验证的视频内容。",
      useCase: "产品讲解",
      ratio: "16:9",
      durationSeconds: 0.1,
      narrationMode: "voiceover",
      style: "editorial",
      brandPreset: "midnight",
    });

    const result = await captureProjectFrames({
      page,
      project,
      compositionId: project.compositions[0]?.id ?? "missing",
      outputDirectory: "/tmp/frames",
    });

    expect(result.totalFrames).toBe(3);
    expect(page.setViewportSize).toHaveBeenCalledWith({
      width: 1920,
      height: 1080,
    });
    expect(contents).toHaveLength(3);
    expect(contents.every((content) => content.includes("<svg"))).toBe(true);
    expect(screenshot).toHaveBeenNthCalledWith(1, {
      path: "/tmp/frames/frame-000000.png",
      type: "png",
      animations: "disabled",
    });
  });
});
