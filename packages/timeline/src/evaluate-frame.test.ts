import type { Project } from "@scenesvg/schema";
import { createMinimalProject } from "@scenesvg/test-fixtures";
import { describe, expect, it } from "vitest";

import { evaluateFrame, TimelineEvaluationError } from "./index.js";

const firstNode = (project: Project) => {
  const node = project.scenes.at(0)?.nodes.at(0);
  if (node === undefined) {
    throw new Error("Timeline fixture requires a node.");
  }
  return node;
};

describe("evaluateFrame", () => {
  it("evaluates tracks with later array order winning", () => {
    const project = createMinimalProject();
    const node = firstNode(project);
    node.animations.push(
      {
        property: "position",
        keyframes: [
          { frame: 0, value: [10, 20] },
          { frame: 10, value: [30, 40] },
        ],
      },
      {
        property: "opacity",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 10, value: 1 },
        ],
      },
      {
        property: "opacity",
        keyframes: [
          { frame: 0, value: 1 },
          { frame: 10, value: 0.5 },
        ],
      },
    );

    const evaluated = evaluateFrame({
      project,
      compositionId: "composition-1",
      frame: 5,
    });
    expect(evaluated.nodes[0]?.state).toMatchObject({
      position: [20, 30],
      opacity: 0.75,
    });
  });

  it("omits hidden nodes", () => {
    const project = createMinimalProject();
    firstNode(project).hidden = true;
    expect(
      evaluateFrame({ project, compositionId: "composition-1", frame: 0 })
        .nodes,
    ).toEqual([]);
  });

  it("omits descendants of hidden groups", () => {
    const project = createMinimalProject();
    const scene = project.scenes[0];
    if (scene === undefined) {
      throw new Error("Timeline fixture requires a scene.");
    }
    scene.nodes.push({
      id: "hidden-group",
      type: "group",
      hidden: true,
      props: {
        x: 0,
        y: 0,
        rotation: 0,
        opacity: 1,
        scaleX: 1,
        scaleY: 1,
        childIds: ["rect-1"],
      },
      animations: [],
    });
    expect(
      evaluateFrame({ project, compositionId: "composition-1", frame: 0 })
        .nodes,
    ).toEqual([]);
  });

  it("resolves brand tokens to concrete RGBA values", () => {
    const evaluated = evaluateFrame({
      project: createMinimalProject(),
      compositionId: "composition-1",
      frame: 0,
    });
    expect(evaluated.nodes[0]?.state.fill).toBe("#3366FFFF");
  });

  it("applies composition-scoped layout overrides before animation evaluation", () => {
    const project = createMinimalProject();
    firstNode(project).animations.push({
      property: "position",
      keyframes: [
        { frame: 0, value: [100, 200] },
        { frame: 10, value: [200, 300] },
      ],
    });
    project.layoutOverrides = [
      {
        compositionId: "composition-1",
        nodeId: "rect-1",
        props: { x: 240, y: 360, width: 500 },
      },
    ];
    const evaluated = evaluateFrame({
      project,
      compositionId: "composition-1",
      frame: 0,
    });
    expect(evaluated.nodes[0]?.state.position).toEqual([240, 360]);
    expect(evaluated.nodes[0]?.props).toMatchObject({ width: 500 });
    project.layoutOverrides = [
      {
        compositionId: "composition-1",
        nodeId: "rect-1",
        props: { width: 480 },
      },
    ];
    expect(
      evaluateFrame({ project, compositionId: "composition-1", frame: 0 })
        .nodes[0]?.state.position,
    ).toEqual([100, 200]);
  });

  it("composes group transforms into child world transforms", () => {
    const project = createMinimalProject();
    const scene = project.scenes.at(0);
    if (scene === undefined) {
      throw new Error("Timeline fixture requires a scene.");
    }
    scene.nodes.push({
      id: "group-1",
      type: "group",
      props: {
        x: 10,
        y: 20,
        rotation: 0,
        opacity: 0.5,
        scaleX: 2,
        scaleY: 3,
        childIds: ["rect-1"],
      },
      animations: [],
    });
    const node = firstNode(project);
    node.props.x = 5;
    node.props.y = 6;

    const evaluated = evaluateFrame({
      project,
      compositionId: "composition-1",
      frame: 0,
    });
    expect(
      evaluated.nodes.find(({ id }) => id === "rect-1")?.worldTransform,
    ).toEqual({
      position: [20, 38],
      scale: [2, 3],
      rotation: 0,
      opacity: 0.5,
    });
  });

  it("evaluates every property family and preserves node metadata", () => {
    const project = createMinimalProject();
    const scene = project.scenes[0];
    if (scene === undefined) {
      throw new Error("Timeline fixture requires a scene.");
    }
    scene.nodes.push({
      id: "path-1",
      type: "path",
      name: "Animated path",
      locked: true,
      props: {
        x: 0,
        y: 0,
        rotation: 0,
        opacity: 1,
        fill: "brand.colors.background",
        stroke: "brand.colors.warning",
        strokeWidth: 2,
        d: "M0 0 L10 10",
        pathProgress: 0,
        strokeDashoffset: 10,
      },
      animations: [
        { property: "scale", keyframes: [{ frame: 0, value: [2, 3] }] },
        { property: "rotation", keyframes: [{ frame: 0, value: 45 }] },
        {
          property: "fill",
          keyframes: [{ frame: 0, value: "brand.colors.positive" }],
        },
        { property: "stroke", keyframes: [{ frame: 0, value: "#12345678" }] },
        { property: "strokeDashoffset", keyframes: [{ frame: 0, value: 5 }] },
        { property: "pathProgress", keyframes: [{ frame: 0, value: 0.5 }] },
        { property: "textReveal", keyframes: [{ frame: 0, value: 0.25 }] },
        { property: "numberValue", keyframes: [{ frame: 0, value: 42 }] },
      ],
    });

    const evaluated = evaluateFrame({
      project,
      compositionId: "composition-1",
      frame: 0,
    });
    const path = evaluated.nodes.find(({ id }) => id === "path-1");
    expect(path).toMatchObject({ name: "Animated path", locked: true });
    expect(path?.state).toMatchObject({
      scale: [2, 3],
      rotation: 45,
      fill: "#118833FF",
      stroke: "#12345678",
      strokeDashoffset: 5,
      pathProgress: 0.5,
      textReveal: 0.25,
      numberValue: 42,
    });
  });

  it("maps text color to evaluated fill and freezes the result", () => {
    const evaluated = evaluateFrame({
      project: createMinimalProject(),
      compositionId: "composition-1",
      frame: 20,
    });
    expect(evaluated.nodes[0]?.state.fill).toBe("#111111FF");
    expect(Object.isFrozen(evaluated)).toBe(true);
    expect(Object.isFrozen(evaluated.nodes[0]?.state)).toBe(true);
  });

  it("resolves chart series color tokens before rendering", () => {
    const project = createMinimalProject();
    const scene = project.scenes[0];
    if (scene === undefined) {
      throw new Error("Timeline fixture requires a scene.");
    }
    scene.nodes.push({
      id: "chart-1",
      type: "chart",
      props: {
        x: 0,
        y: 0,
        rotation: 0,
        opacity: 1,
        width: 300,
        height: 200,
        chartType: "bar",
        labels: ["A"],
        series: [
          {
            id: "series-1",
            label: "Value",
            values: [4],
            color: "brand.colors.accent",
          },
        ],
        showLegend: false,
      },
      animations: [],
    });
    const chart = evaluateFrame({
      project,
      compositionId: "composition-1",
      frame: 0,
    }).nodes.find(({ id }) => id === "chart-1");
    expect(chart?.state.chartColors).toEqual(["#3366FFFF"]);
  });

  it("terminates deterministic world-transform resolution for group cycles", () => {
    const project = createMinimalProject();
    const scene = project.scenes[0];
    if (scene === undefined) {
      throw new Error("Timeline fixture requires a scene.");
    }
    scene.nodes.push(
      {
        id: "group-a",
        type: "group",
        props: {
          x: 1,
          y: 2,
          rotation: 0,
          opacity: 1,
          scaleX: 1,
          scaleY: 1,
          childIds: ["group-b"],
        },
        animations: [],
      },
      {
        id: "group-b",
        type: "group",
        props: {
          x: 3,
          y: 4,
          rotation: 0,
          opacity: 1,
          scaleX: 1,
          scaleY: 1,
          childIds: ["group-a"],
        },
        animations: [],
      },
    );
    const first = evaluateFrame({
      project,
      compositionId: "composition-1",
      frame: 0,
    });
    const second = evaluateFrame({
      project,
      compositionId: "composition-1",
      frame: 0,
    });
    expect(first).toEqual(second);
  });

  it("rejects an unknown composition before evaluating its scenes", () => {
    try {
      evaluateFrame({
        project: createMinimalProject(),
        compositionId: "missing",
        frame: 0,
      });
      throw new Error("Expected frame evaluation to fail.");
    } catch (error: unknown) {
      expect(error).toBeInstanceOf(TimelineEvaluationError);
      expect((error as TimelineEvaluationError).code).toBe(
        "COMPOSITION_NOT_FOUND",
      );
    }
  });

  it("is deeply equal across 100 repeated evaluations", () => {
    const input = {
      project: createMinimalProject(),
      compositionId: "composition-1",
      frame: 17,
    };
    const baseline = evaluateFrame(input);
    for (let iteration = 0; iteration < 100; iteration += 1) {
      expect(evaluateFrame(input)).toEqual(baseline);
    }
  });
});
