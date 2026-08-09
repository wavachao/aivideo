import { ProjectSchema } from "@scenesvg/schema";
import { createGoldenProject } from "@scenesvg/test-fixtures";
import { evaluateFrame } from "@scenesvg/timeline";
import { describe, expect, it } from "vitest";

import { renderStaticSvg } from "./index.js";

const expectedNodeTypes = [
  "chart",
  "ellipse",
  "group",
  "icon",
  "image",
  "line",
  "mask",
  "path",
  "rect",
  "text",
] as const;

const expectedProperties = [
  "fill",
  "numberValue",
  "opacity",
  "pathProgress",
  "position",
  "rotation",
  "scale",
  "stroke",
  "strokeDashoffset",
  "textReveal",
] as const;

describe("golden scene pipeline", () => {
  it("contains the complete node and animation contract", () => {
    const project = ProjectSchema.parse(createGoldenProject());
    const nodes = project.scenes.flatMap(({ nodes: sceneNodes }) => sceneNodes);
    expect([...new Set(nodes.map(({ type }) => type))].sort()).toEqual(
      expectedNodeTypes,
    );
    expect(
      [
        ...new Set(
          nodes.flatMap(({ animations }) =>
            animations.map(({ property }) => property),
          ),
        ),
      ].sort(),
    ).toEqual(expectedProperties);
    expect(project.scenes).toHaveLength(3);
    expect(
      project.compositions.map(({ width, height }) => [width, height]),
    ).toEqual([
      [1080, 1920],
      [1920, 1080],
      [1080, 1080],
    ]);
  });

  it("evaluates and safely renders five golden frames for every composition", () => {
    const project = ProjectSchema.parse(createGoldenProject());
    for (const composition of project.compositions) {
      const totalFrames = composition.sceneIds.reduce((total, sceneId) => {
        const scene = project.scenes.find(({ id }) => id === sceneId);
        if (scene === undefined) {
          throw new Error("Golden composition references a missing scene.");
        }
        return total + scene.durationFrames;
      }, 0);
      for (const percent of [0, 0.25, 0.5, 0.75, 1]) {
        const frame = Math.floor((totalFrames - 1) * percent);
        const evaluated = evaluateFrame({
          project,
          compositionId: composition.id,
          frame,
        });
        const svg = renderStaticSvg(evaluated);
        expect(svg).not.toMatch(/NaN|undefined/);
        expect(svg).not.toMatch(/<(?:script|foreignObject|iframe)\b/i);
        expect(svg).not.toMatch(/(?:href|src)="https?:\/\//i);
        expect(svg).toMatchSnapshot(`${composition.id}-frame-${String(frame)}`);
      }
    }
  });
});
