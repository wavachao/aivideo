import {
  BatchCommand,
  UpdateNodeCommand,
  type EditorCommand,
} from "@scenesvg/editor-store";
import { NodeSchema, type Node } from "@scenesvg/schema";

export const mixedValue = <Value>(
  nodes: readonly Node[],
  read: (node: Node) => Value,
): Value | "Mixed" => {
  const first = nodes[0];
  if (first === undefined) return "Mixed";
  const value = read(first);
  return nodes.every((node) => Object.is(read(node), value)) ? value : "Mixed";
};

export const updateSelection = (
  label: string,
  nodes: readonly Node[],
  update: (node: Node) => unknown,
): EditorCommand =>
  new BatchCommand(
    label,
    nodes
      .filter(({ locked }) => locked !== true)
      .map(
        ({ id }) =>
          new UpdateNodeCommand(
            id,
            (node) => NodeSchema.parse(update(node)),
            label,
          ),
      ),
  );

export const numericProp = (
  node: Node,
  key: "x" | "y" | "rotation" | "opacity",
) => node.props[key];

export const updateNumericProp = (
  node: Node,
  key: "x" | "y" | "rotation" | "opacity",
  value: number,
) => ({ ...node, props: { ...node.props, [key]: value } });
