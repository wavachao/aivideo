import type { EditorStore } from "@scenesvg/editor-store";
import type { Node } from "@scenesvg/schema";

import { ColorField } from "../../components/color-field.js";
import { mixedValue, updateSelection } from "./inspector-values.js";

interface StylePanelProps {
  readonly nodes: readonly Node[];
  readonly execute: EditorStore["execute"];
}

const paintValue = (node: Node): string | undefined => {
  if (node.type === "text") return node.props.color;
  if (["rect", "ellipse", "path", "icon"].includes(node.type)) {
    return "fill" in node.props ? node.props.fill : undefined;
  }
  return undefined;
};

const paintedNode = (node: Node, color: string): unknown => {
  if (node.type === "text") return { ...node, props: { ...node.props, color } };
  if (
    node.type === "rect" ||
    node.type === "ellipse" ||
    node.type === "path" ||
    node.type === "icon"
  ) {
    return { ...node, props: { ...node.props, fill: color } };
  }
  return node;
};

export const StylePanel = ({ nodes, execute }: StylePanelProps) => {
  const compatible = nodes.filter((node) => paintValue(node) !== undefined);
  if (compatible.length === 0) return null;
  return (
    <section className="inspector-section">
      <h2>样式</h2>
      <ColorField
        label="填充"
        value={mixedValue(compatible, (node) => paintValue(node) ?? "")}
        onCommit={(color) => {
          execute(
            updateSelection("Set fill", compatible, (node) =>
              paintedNode(node, color),
            ),
          );
        }}
      />
    </section>
  );
};
