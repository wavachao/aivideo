import type { EvaluatedNode } from "@scenesvg/timeline";
import {
  createElement,
  Fragment,
  type ReactElement,
  type ReactNode,
} from "react";

import { controlledAssetUrl, localUrlReference } from "./escape.js";

export type RenderMode = "editor" | "preview" | "export";

export class RendererError extends Error {
  readonly code = "RENDER_NODE_UNSUPPORTED";

  constructor() {
    super("[RENDER_NODE_UNSUPPORTED] Evaluated node type cannot be rendered.");
    this.name = "RendererError";
  }
}

interface RenderContext {
  readonly nodesById: ReadonlyMap<string, EvaluatedNode>;
  readonly selectedNodeIds: ReadonlySet<string>;
  readonly mode: RenderMode;
  readonly visiting: ReadonlySet<string>;
}

const transform = (node: EvaluatedNode): string => {
  const { position, rotation, scale } = node.state;
  return [
    "translate(",
    position[0],
    " ",
    position[1],
    ") rotate(",
    rotation,
    ") scale(",
    scale[0],
    " ",
    scale[1],
    ")",
  ].join("");
};

const commonProps = (node: EvaluatedNode, context: RenderContext) => ({
  "data-node-id": node.id,
  ...(context.mode === "editor" && context.selectedNodeIds.has(node.id)
    ? { "data-selected": true }
    : {}),
  transform: transform(node),
  opacity: node.state.opacity,
});

const paintProps = (node: EvaluatedNode) => ({
  fill: node.state.fill ?? "none",
  stroke: node.state.stroke ?? "none",
});

const characterWidth = (character: string, fontSize: number): number => {
  if (/\s/u.test(character)) return fontSize * 0.33;
  return /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(
    character,
  )
    ? fontSize
    : fontSize * 0.55;
};

const wrapTextLines = (
  text: string,
  fontSize: number,
  maxWidth: number,
): readonly string[] => {
  const lines: string[] = [];
  let line = "";
  let width = 0;
  for (const character of text) {
    if (character === "\n") {
      lines.push(line);
      line = "";
      width = 0;
      continue;
    }
    const nextWidth = characterWidth(character, fontSize);
    if (line.length > 0 && width + nextWidth > maxWidth) {
      lines.push(line.trimEnd());
      line = character.trimStart();
      width = line.length === 0 ? 0 : nextWidth;
    } else {
      line += character;
      width += nextWidth;
    }
  }
  lines.push(line);
  return lines;
};

const renderText = (
  node: Extract<EvaluatedNode, { type: "text" }>,
  context: RenderContext,
) =>
  createElement(
    "text",
    {
      ...commonProps(node, context),
      fill: node.state.fill,
      fontFamily: node.props.fontFamily,
      fontSize: node.props.fontSize,
      fontWeight: node.props.fontWeight,
      letterSpacing: node.props.letterSpacing,
      textAnchor:
        node.props.textAlign === "start"
          ? "start"
          : node.props.textAlign === "center"
            ? "middle"
            : "end",
    },
    wrapTextLines(
      node.props.text,
      node.props.fontSize,
      node.props.maxWidth,
    ).map((line, index) =>
      createElement(
        "tspan",
        {
          key: index,
          x: 0,
          dy: index === 0 ? 0 : node.props.fontSize * node.props.lineHeight,
        },
        line,
      ),
    ),
  );

const renderShape = (
  node: Extract<EvaluatedNode, { type: "rect" | "ellipse" | "line" | "path" }>,
  context: RenderContext,
): ReactElement => {
  const common = commonProps(node, context);
  switch (node.type) {
    case "rect":
      return createElement("rect", {
        ...common,
        ...paintProps(node),
        width: node.props.width,
        height: node.props.height,
        rx: node.props.radius,
        strokeWidth: node.props.strokeWidth,
      });
    case "ellipse":
      return createElement("ellipse", {
        ...common,
        ...paintProps(node),
        rx: node.props.radiusX,
        ry: node.props.radiusY,
        strokeWidth: node.props.strokeWidth,
      });
    case "line":
      return createElement("line", {
        ...common,
        x1: 0,
        y1: 0,
        x2: node.props.x2 - node.props.x,
        y2: node.props.y2 - node.props.y,
        stroke: node.state.stroke,
        strokeWidth: node.props.strokeWidth,
        strokeDashoffset: node.state.strokeDashoffset,
      });
    case "path":
      return createElement("path", {
        ...common,
        ...paintProps(node),
        d: node.props.d,
        pathLength: node.state.pathProgress === undefined ? undefined : 1,
        strokeDasharray: node.state.pathProgress === undefined ? undefined : 1,
        strokeDashoffset:
          node.state.pathProgress === undefined
            ? node.state.strokeDashoffset
            : 1 - node.state.pathProgress,
        strokeWidth: node.props.strokeWidth,
      });
  }
};

const renderIcon = (
  node: Extract<EvaluatedNode, { type: "icon" }>,
  context: RenderContext,
) =>
  node.props.pathData === undefined
    ? createElement("use", {
        ...commonProps(node, context),
        href: controlledAssetUrl(node.props.assetId ?? "missing"),
        fill: node.state.fill,
      })
    : createElement("path", {
        ...commonProps(node, context),
        d: node.props.pathData,
        fill: node.state.fill,
      });

const renderImage = (
  node: Extract<EvaluatedNode, { type: "image" }>,
  context: RenderContext,
) =>
  createElement("image", {
    ...commonProps(node, context),
    href: controlledAssetUrl(node.props.assetId),
    width: node.props.width,
    height: node.props.height,
    preserveAspectRatio: node.props.fit === "fill" ? "none" : "xMidYMid slice",
  });

const renderBarChart = (
  node: Extract<EvaluatedNode, { type: "chart" }>,
): readonly ReactElement[] => {
  const allValues = node.props.series.flatMap(({ values }) => values);
  const maximum = Math.max(1, ...allValues.map((value) => Math.abs(value)));
  const count = Math.max(1, allValues.length);
  const barWidth = node.props.width / count;
  let barIndex = 0;
  return node.props.series.flatMap((series, seriesIndex) =>
    series.values.map((value) => {
      const height = (Math.abs(value) / maximum) * node.props.height;
      const element = createElement("rect", {
        key: [series.id, barIndex].join("-"),
        x: barIndex * barWidth,
        y: node.props.height - height,
        width: barWidth * 0.8,
        height,
        fill: node.state.chartColors?.[seriesIndex] ?? "#000000FF",
      });
      barIndex += 1;
      return element;
    }),
  );
};

const renderChart = (
  node: Extract<EvaluatedNode, { type: "chart" }>,
  context: RenderContext,
) =>
  createElement(
    "g",
    { ...commonProps(node, context), "data-chart-type": node.props.chartType },
    node.props.chartType === "bar"
      ? renderBarChart(node)
      : createElement("polyline", {
          points: node.props.series[0]?.values
            .map((value, index, values) =>
              [
                (index / Math.max(1, values.length - 1)) * node.props.width,
                node.props.height - value,
              ].join(","),
            )
            .join(" "),
          fill:
            node.props.chartType === "line"
              ? "none"
              : node.state.chartColors?.[0],
          stroke: node.state.chartColors?.[0],
        }),
  );

const nextContext = (
  context: RenderContext,
  nodeId: string,
): RenderContext => ({
  ...context,
  visiting: new Set(context.visiting).add(nodeId),
});

const renderReferencedNode = (
  nodeId: string,
  context: RenderContext,
): ReactNode => {
  if (context.visiting.has(nodeId)) {
    return null;
  }
  const child = context.nodesById.get(nodeId);
  return child === undefined
    ? null
    : renderNode(child, nextContext(context, nodeId));
};

const renderGroup = (
  node: Extract<EvaluatedNode, { type: "group" }>,
  context: RenderContext,
) =>
  createElement(
    "g",
    commonProps(node, context),
    node.props.childIds.map((childId) =>
      createElement(
        Fragment,
        { key: childId },
        renderReferencedNode(childId, context),
      ),
    ),
  );

const renderMask = (
  node: Extract<EvaluatedNode, { type: "mask" }>,
  context: RenderContext,
) => {
  const resourceId = `mask-${node.id}`;
  return createElement(
    "g",
    commonProps(node, context),
    createElement(
      "defs",
      null,
      createElement(
        "mask",
        { id: resourceId },
        renderReferencedNode(node.props.maskNodeId, context),
      ),
    ),
    createElement(
      "g",
      { mask: localUrlReference(resourceId) },
      renderReferencedNode(node.props.contentNodeId, context),
    ),
  );
};

export const renderNode = (
  node: EvaluatedNode,
  context: RenderContext,
): ReactNode => {
  switch (node.type) {
    case "text":
      return renderText(node, context);
    case "rect":
    case "ellipse":
    case "line":
    case "path":
      return renderShape(node, context);
    case "icon":
      return renderIcon(node, context);
    case "image":
      return renderImage(node, context);
    case "group":
      return renderGroup(node, context);
    case "chart":
      return renderChart(node, context);
    case "mask":
      return renderMask(node, context);
    default:
      throw new RendererError();
  }
};

export const renderNodeForest = (
  nodes: readonly EvaluatedNode[],
  mode: RenderMode,
  selectedNodeIds: ReadonlySet<string>,
): readonly ReactNode[] => {
  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  const claimed = new Set<string>();
  nodes.forEach((node) => {
    if (node.type === "group") {
      node.props.childIds.forEach((id) => claimed.add(id));
    } else if (node.type === "mask") {
      claimed.add(node.props.contentNodeId);
      claimed.add(node.props.maskNodeId);
    }
  });
  const context: RenderContext = {
    nodesById,
    selectedNodeIds,
    mode,
    visiting: new Set(),
  };
  return nodes
    .filter((node) => !claimed.has(node.id))
    .map((node) =>
      createElement(
        Fragment,
        { key: node.id },
        renderNode(node, nextContext(context, node.id)),
      ),
    );
};
