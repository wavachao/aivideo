import type { EvaluatedComposition, EvaluatedNode } from "@scenesvg/timeline";

interface Bounds {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

const nodeBounds = (node: EvaluatedNode): Bounds | undefined => {
  const [x, y] = node.worldTransform.position;
  switch (node.type) {
    case "rect":
    case "image":
    case "chart":
      return { x, y, width: node.props.width, height: node.props.height };
    case "ellipse":
      return {
        x: x - node.props.radiusX,
        y: y - node.props.radiusY,
        width: node.props.radiusX * 2,
        height: node.props.radiusY * 2,
      };
    case "text":
      return {
        x,
        y: y - node.props.fontSize,
        width: Math.min(
          node.props.maxWidth,
          node.props.text.length * node.props.fontSize * 0.55,
        ),
        height: node.props.fontSize * node.props.lineHeight,
      };
    case "icon":
      return { x, y, width: node.props.width, height: node.props.height };
    case "line":
      return {
        x: Math.min(x, node.props.x2),
        y: Math.min(y, node.props.y2),
        width: Math.abs(node.props.x2 - x),
        height: Math.abs(node.props.y2 - y),
      };
    case "path":
    case "group":
    case "mask":
      return undefined;
  }
};

interface SelectionOverlayProps {
  readonly value: EvaluatedComposition;
  readonly selectedNodeIds: ReadonlySet<string>;
}

export const SelectionOverlay = ({
  value,
  selectedNodeIds,
}: SelectionOverlayProps) => {
  const selected = value.nodes.filter(({ id }) => selectedNodeIds.has(id));
  const bounds = selected.flatMap((node) => {
    const value = nodeBounds(node);
    return value === undefined ? [] : [{ id: node.id, value }];
  });
  const marginX = value.width * 0.05;
  const marginY = value.height * 0.05;
  const outsideSafeArea = bounds.some(
    ({ value: box }) =>
      box.x < marginX ||
      box.y < marginY ||
      box.x + box.width > value.width - marginX ||
      box.y + box.height > value.height - marginY,
  );
  if (selected.length === 0) return null;
  return (
    <>
      <svg
        className="selection-overlay"
        viewBox={`0 0 ${String(value.width)} ${String(value.height)}`}
        aria-hidden="true"
      >
        <rect
          className="safe-area-guide"
          x={marginX}
          y={marginY}
          width={value.width - marginX * 2}
          height={value.height - marginY * 2}
        />
        {bounds.map(({ id, value: box }) => (
          <rect className="selection-box" key={id} {...box} />
        ))}
      </svg>
      <span
        className={outsideSafeArea ? "safe-warning" : "safe-status"}
        role="status"
      >
        {outsideSafeArea ? "内容超出安全区" : "内容位于安全区内"}
      </span>
    </>
  );
};
