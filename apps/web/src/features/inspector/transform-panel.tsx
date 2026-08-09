import type { EditorStore } from "@scenesvg/editor-store";
import type { Node } from "@scenesvg/schema";

import { NumberField } from "../../components/number-field.js";
import {
  mixedValue,
  numericProp,
  updateNumericProp,
  updateSelection,
} from "./inspector-values.js";

interface TransformPanelProps {
  readonly nodes: readonly Node[];
  readonly execute: EditorStore["execute"];
}

interface TransformField {
  readonly label: string;
  readonly key: "x" | "y" | "rotation" | "opacity";
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
}

const fields: readonly TransformField[] = [
  { label: "X", key: "x" },
  { label: "Y", key: "y" },
  { label: "旋转", key: "rotation" },
  { label: "不透明度", key: "opacity", min: 0, max: 1, step: 0.05 },
];

type Dimension = "width" | "height";

const dimensionValue = (
  node: Node,
  dimension: Dimension,
): number | undefined => {
  if (dimension === "width" && node.type === "text") return node.props.maxWidth;
  if (
    node.type === "rect" ||
    node.type === "image" ||
    node.type === "icon" ||
    node.type === "chart"
  ) {
    return node.props[dimension];
  }
  return undefined;
};

const dimensionNode = (node: Node, dimension: Dimension, value: number) => {
  if (dimension === "width" && node.type === "text") {
    return { ...node, props: { ...node.props, maxWidth: value } };
  }
  return { ...node, props: { ...node.props, [dimension]: value } };
};

const DimensionField = ({
  label,
  dimension,
  nodes,
  execute,
}: TransformPanelProps & {
  readonly label: string;
  readonly dimension: Dimension;
}) => {
  const compatible = nodes.every(
    (node) => dimensionValue(node, dimension) !== undefined,
  );
  if (!compatible) return null;
  return (
    <NumberField
      label={label}
      value={mixedValue(nodes, (node) => dimensionValue(node, dimension) ?? 0)}
      min={0}
      onCommit={(value) => {
        execute(
          updateSelection(`Set ${dimension}`, nodes, (node) =>
            dimensionNode(node, dimension, value),
          ),
        );
      }}
    />
  );
};

export const TransformPanel = ({ nodes, execute }: TransformPanelProps) => (
  <section className="inspector-section">
    <h2>变换</h2>
    <div className="inspector-grid">
      {fields.map(({ label, key, min, max, step }) => (
        <NumberField
          key={key}
          label={label}
          value={mixedValue(nodes, (node) => numericProp(node, key))}
          min={min}
          max={max}
          step={step}
          onCommit={(value) => {
            execute(
              updateSelection(`Set ${key}`, nodes, (node) =>
                updateNumericProp(node, key, value),
              ),
            );
          }}
        />
      ))}
      <DimensionField
        label="宽度"
        dimension="width"
        nodes={nodes}
        execute={execute}
      />
      <DimensionField
        label="高度"
        dimension="height"
        nodes={nodes}
        execute={execute}
      />
    </div>
  </section>
);
