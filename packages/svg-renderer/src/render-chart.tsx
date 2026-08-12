import type { EvaluatedNode } from "@scenesvg/timeline";
import { createElement, type ReactElement } from "react";

type ChartNode = Extract<EvaluatedNode, { type: "chart" }>;

const renderBarChart = (node: ChartNode): readonly ReactElement[] => {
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

const renderLineChart = (node: ChartNode): readonly ReactElement[] =>
  node.props.series.map((series, seriesIndex) => {
    const minimum = Math.min(0, ...series.values);
    const maximum = Math.max(0, ...series.values);
    const range = Math.max(1, maximum - minimum);
    return createElement("polyline", {
      key: series.id,
      points: series.values
        .map((value, index, values) =>
          [
            (index / Math.max(1, values.length - 1)) * node.props.width,
            node.props.height - ((value - minimum) / range) * node.props.height,
          ].join(","),
        )
        .join(" "),
      fill: "none",
      stroke: node.state.chartColors?.[seriesIndex] ?? "#000000FF",
      strokeWidth: Math.max(3, node.props.height * 0.012),
      strokeLinecap: "round",
      strokeLinejoin: "round",
    });
  });

const renderRadialChart = (node: ChartNode): readonly ReactElement[] => {
  const values = node.props.series[0]?.values.map((value) =>
    Math.max(0, value),
  );
  if (values === undefined) return [];
  const total = Math.max(
    1,
    values.reduce((sum, value) => sum + value, 0),
  );
  const radius = Math.min(node.props.width, node.props.height) * 0.32;
  const centerX = node.props.width / 2;
  const centerY = node.props.height / 2;
  let offset = 0;
  return values.map((value, index) => {
    const percentage = (value / total) * 100;
    const visiblePercentage = Math.max(0, percentage - 0.8);
    const element = createElement("circle", {
      key: `${node.id}-segment-${String(index)}`,
      cx: centerX,
      cy: centerY,
      r: radius,
      fill: "none",
      stroke: node.state.chartColors?.[0] ?? "#000000FF",
      strokeOpacity: Math.max(0.35, 1 - index * 0.2),
      strokeWidth: node.props.chartType === "pie" ? radius * 2 : radius * 0.48,
      pathLength: 100,
      strokeDasharray: `${String(visiblePercentage)} ${String(100 - visiblePercentage)}`,
      strokeDashoffset: -offset,
      transform: `rotate(-90 ${String(centerX)} ${String(centerY)})`,
    });
    offset += percentage;
    return element;
  });
};

export const renderChartChildren = (
  node: ChartNode,
): readonly ReactElement[] =>
  node.props.chartType === "bar"
    ? renderBarChart(node)
    : node.props.chartType === "line"
      ? renderLineChart(node)
      : renderRadialChart(node);
