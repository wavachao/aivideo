import type { EvaluatedNode } from "@scenesvg/timeline";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  controlledAssetUrl,
  localUrlReference,
  SvgComposition,
} from "./index.js";
import type { RendererError } from "./index.js";
import {
  rendererComposition as composition,
  rendererNodes as nodes,
} from "./renderer-test-fixture.js";

describe("SvgComposition", () => {
  it.each([
    ["text-1", "text"],
    ["rect-1", "rect"],
    ["ellipse-1", "ellipse"],
    ["line-1", "line"],
    ["path-1", "path"],
    ["icon-1", "path"],
    ["image-1", "image"],
    ["group-1", "g"],
    ["chart-1", "g"],
    ["mask-1", "g"],
  ])("renders %s as semantic <%s>", (nodeId, tag) => {
    const markup = renderToStaticMarkup(
      createElement(SvgComposition, { value: composition(), mode: "preview" }),
    );
    expect(markup).toContain(`<${tag} data-node-id="${nodeId}"`);
  });

  it("escapes hostile text and only emits controlled asset URLs", () => {
    const markup = renderToStaticMarkup(
      createElement(SvgComposition, { value: composition(), mode: "export" }),
    );
    expect(markup).toContain(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; safe",
    );
    expect(markup).not.toContain("<script>");
    expect(markup).toContain('href="asset://asset-1"');
    expect(markup).not.toMatch(/(?:href|src)="https?:\/\//);
  });

  it("adds selection metadata only in editor mode", () => {
    const selectedNodeIds = new Set(["rect-1"]);
    const editor = renderToStaticMarkup(
      createElement(SvgComposition, {
        value: composition(),
        mode: "editor",
        selectedNodeIds,
      }),
    );
    const exported = renderToStaticMarkup(
      createElement(SvgComposition, {
        value: composition(),
        mode: "export",
        selectedNodeIds,
      }),
    );
    expect(editor).toContain('data-selected="true"');
    expect(exported).not.toContain("data-selected");
    expect(exported).not.toContain("data-editor-handle");
  });

  it("wraps text into deterministic tspans within maxWidth", () => {
    const text = nodes().find(({ id }) => id === "text-1");
    if (text?.type !== "text")
      throw new Error("Renderer fixture requires text.");
    const wrapped = {
      ...text,
      props: {
        ...text.props,
        text: "结构化场景需要稳定自动换行",
        maxWidth: 128,
      },
    };
    const markup = renderToStaticMarkup(
      createElement(SvgComposition, {
        value: composition([wrapped]),
        mode: "preview",
      }),
    );
    expect(markup.match(/<tspan/g)).toHaveLength(4);
    expect(markup).toContain('dominant-baseline="hanging"');
    expect(markup).toContain('x="0" dy="0"');
    expect(markup).toContain('dy="38.4"');
  });

  it("renders alignment, asset, path, image and chart variants", () => {
    const source = nodes();
    const text = source.find(({ id }) => id === "text-1");
    const path = source.find(({ id }) => id === "path-1");
    const icon = source.find(({ id }) => id === "icon-1");
    const image = source.find(({ id }) => id === "image-1");
    const chart = source.find(({ id }) => id === "chart-1");
    if (
      text?.type !== "text" ||
      path?.type !== "path" ||
      icon?.type !== "icon" ||
      image?.type !== "image" ||
      chart?.type !== "chart"
    ) {
      throw new Error("Renderer fixture variants require typed nodes.");
    }
    const pathState = { ...path.state };
    delete pathState.pathProgress;
    const iconAssetProps = { ...icon.props };
    delete iconAssetProps.pathData;
    iconAssetProps.assetId = "controlled-icon";
    const iconFallbackProps = { ...icon.props };
    delete iconFallbackProps.pathData;
    delete iconFallbackProps.assetId;
    const chartStateWithoutColors = { ...chart.state };
    delete chartStateWithoutColors.chartColors;
    const variants: EvaluatedNode[] = [
      {
        ...text,
        id: "text-center",
        props: { ...text.props, textAlign: "center" },
      },
      { ...text, id: "text-end", props: { ...text.props, textAlign: "end" } },
      {
        ...path,
        id: "path-dash",
        state: { ...pathState, strokeDashoffset: 7 },
      },
      {
        ...icon,
        id: "icon-asset",
        props: iconAssetProps,
      },
      {
        ...icon,
        id: "icon-fallback",
        props: iconFallbackProps,
      },
      { ...image, id: "image-fill", props: { ...image.props, fit: "fill" } },
      {
        ...chart,
        id: "chart-line",
        props: { ...chart.props, chartType: "line" },
      },
      {
        ...chart,
        id: "chart-pie",
        props: { ...chart.props, chartType: "pie" },
        state: chartStateWithoutColors,
      },
      {
        ...chart,
        id: "chart-fallback",
        state: chartStateWithoutColors,
      },
      {
        ...chart,
        id: "chart-empty",
        props: { ...chart.props, series: [] },
        state: chartStateWithoutColors,
      },
    ];
    const markup = renderToStaticMarkup(
      createElement(SvgComposition, {
        value: composition(variants),
        mode: "preview",
      }),
    );
    expect(markup).toContain('text-anchor="middle"');
    expect(markup).toContain('text-anchor="end"');
    expect(markup).toContain('stroke-dashoffset="7"');
    expect(markup).toContain('href="asset://controlled-icon"');
    expect(markup).toContain('href="asset://missing"');
    expect(markup).toContain('preserveAspectRatio="none"');
    expect(markup).toContain('data-chart-type="line"');
    expect(markup).toContain('points="0,90 300,0"');
    expect(markup).toContain('data-chart-type="pie"');
    expect(markup).toContain("<circle");
    expect(markup).toContain('fill="#000000FF"');
  });

  it("terminates reference cycles and ignores missing references", () => {
    const group = nodes().find(({ id }) => id === "group-1");
    if (group?.type !== "group") {
      throw new Error("Renderer fixture requires a group.");
    }
    const graph = [
      {
        ...group,
        id: "root",
        props: { ...group.props, childIds: ["cycle-a", "missing"] },
      },
      {
        ...group,
        id: "cycle-a",
        props: { ...group.props, childIds: ["cycle-b"] },
      },
      {
        ...group,
        id: "cycle-b",
        props: { ...group.props, childIds: ["cycle-a"] },
      },
    ];
    const markup = renderToStaticMarkup(
      createElement(SvgComposition, {
        value: composition(graph),
        mode: "preview",
      }),
    );
    expect(markup).toContain('data-node-id="root"');
    expect(markup).toContain('data-node-id="cycle-a"');
    expect(markup).toContain('data-node-id="cycle-b"');
  });

  it("rejects uncontrolled asset and local reference identifiers", () => {
    expect(() => controlledAssetUrl("https://evil.example/x")).toThrow(
      "Asset reference is not controlled.",
    );
    expect(() => localUrlReference("bad id)")).toThrow(
      "SVG reference is not controlled.",
    );
  });

  it("rejects unsupported evaluated node types with a stable code", () => {
    const invalid = {
      ...nodes()[0],
      type: "video",
    } as unknown as EvaluatedNode;
    expect(() =>
      renderToStaticMarkup(
        createElement(SvgComposition, {
          value: composition([invalid]),
          mode: "preview",
        }),
      ),
    ).toThrow(
      expect.objectContaining<Partial<RendererError>>({
        code: "RENDER_NODE_UNSUPPORTED",
      }),
    );
  });
});
