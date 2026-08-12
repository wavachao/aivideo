import { ProjectSchema } from "@scenesvg/schema";
import { createMinimalProject } from "@scenesvg/test-fixtures";
import { describe, expect, it } from "vitest";

import {
  createProjectJsonArtifact,
  createStaticSvgArtifact,
  safeArtifactFilename,
} from "./non-video-export.js";

describe("non-video export", () => {
  it("renders a static SVG without script elements or remote URLs", () => {
    const source = createMinimalProject();
    const firstScene = source.scenes.find((scene) =>
      scene.nodes.some((node) => node.type === "text"),
    );
    const firstNode = firstScene?.nodes.find((node) => node.type === "text");
    const project = ProjectSchema.parse({
      ...source,
      scenes: source.scenes.map((scene) =>
        scene.id === firstScene?.id
          ? {
              ...scene,
              nodes: scene.nodes.map((node) =>
                node.id === firstNode?.id
                  ? {
                      ...node,
                      props: {
                        ...node.props,
                        text: '<script src="https://evil.example/x.js"></script>',
                      },
                    }
                  : node,
              ),
            }
          : scene,
      ),
    });
    const artifact = createStaticSvgArtifact({
      project,
      compositionId: project.compositions[0]?.id ?? "missing",
      frame: source.scenes[0]?.durationFrames ?? 0,
    });

    expect(artifact.contentType).toBe("image/svg+xml");
    expect(artifact.text).not.toMatch(/<script|(?:href|src)=["']https?:\/\//iu);
    expect(artifact.text).toContain("&lt;script");
  });

  it("round trips a complete Project JSON through ProjectSchema", () => {
    const project = createMinimalProject();
    const artifact = createProjectJsonArtifact(project);
    expect(ProjectSchema.parse(JSON.parse(artifact.text) as unknown)).toEqual(
      project,
    );
    expect(artifact.contentType).toBe("application/json");
  });

  it("creates deterministic filenames without path separators", () => {
    expect(safeArtifactFilename("../../project\\private", "png", 12)).toBe(
      "project-private-frame-12.png",
    );
  });
});
