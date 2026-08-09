import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import {
  BatchCommand,
  UpdateNodeCommand,
  type EditorStore,
} from "@scenesvg/editor-store";
import { NodeSchema, type Node } from "@scenesvg/schema";
import { SvgComposition } from "@scenesvg/svg-renderer";
import { evaluateFrame } from "@scenesvg/timeline";

import { useEditorStore } from "../editor/editor-provider.js";
import {
  createPointerTransform,
  type CanvasPoint,
} from "./pointer-transform.js";
import { SelectionOverlay } from "./selection-overlay.js";

interface CanvasStageProps {
  readonly compositionId: string;
  readonly frame: number;
}

interface DragState {
  readonly start: CanvasPoint;
  readonly nodeIds: readonly string[];
}

const nodeIdFromTarget = (target: EventTarget | null): string | undefined =>
  target instanceof Element
    ? (target.closest("[data-node-id]")?.getAttribute("data-node-id") ??
      undefined)
    : undefined;

const selectedAfterClick = (
  selection: ReadonlySet<string>,
  nodeId: string,
  additive: boolean,
) => {
  const next = additive ? new Set(selection) : new Set<string>();
  if (additive && next.has(nodeId)) next.delete(nodeId);
  else next.add(nodeId);
  return next;
};

const translatedNode = (node: Node, delta: CanvasPoint): Node =>
  NodeSchema.parse({
    ...node,
    props: {
      ...node.props,
      x: node.props.x + delta.x,
      y: node.props.y + delta.y,
    },
  });

const moveCommands = (
  projectNodes: readonly Node[],
  nodeIds: readonly string[],
  delta: CanvasPoint,
) =>
  nodeIds.flatMap((nodeId) => {
    const node = projectNodes.find(({ id }) => id === nodeId);
    if (node === undefined || node.locked === true) return [];
    return [
      new UpdateNodeCommand(
        nodeId,
        (current) => translatedNode(current, delta),
        "Move node",
      ),
    ];
  });

interface PointerDragInput {
  readonly selection: ReadonlySet<string>;
  readonly sourceNodes: readonly Node[];
  readonly compositionWidth: number;
  readonly setSelection: EditorStore["setSelection"];
  readonly execute: EditorStore["execute"];
}

const dragDelta = (
  active: DragState,
  event: PointerEvent<HTMLElement>,
  compositionWidth: number,
): CanvasPoint => {
  const renderedWidth = event.currentTarget.getBoundingClientRect().width;
  const transform = createPointerTransform({
    nodeIds: active.nodeIds,
    start: active.start,
    end: { x: event.clientX, y: event.clientY },
    pixelsPerUnit: renderedWidth > 0 ? renderedWidth / compositionWidth : 1,
  });
  return {
    x: transform.to.x - transform.from.x,
    y: transform.to.y - transform.from.y,
  };
};

const usePointerDrag = (input: PointerDragInput) => {
  const drag = useRef<DragState | undefined>(undefined);
  const pointerDown = (event: PointerEvent<HTMLElement>) => {
    const nodeId = nodeIdFromTarget(event.target);
    if (nodeId === undefined) return;
    const next = input.selection.has(nodeId)
      ? input.selection
      : selectedAfterClick(input.selection, nodeId, event.shiftKey);
    input.setSelection(next);
    drag.current = {
      start: { x: event.clientX, y: event.clientY },
      nodeIds: [...next],
    };
  };
  const pointerUp = (event: PointerEvent<HTMLElement>) => {
    const active = drag.current;
    drag.current = undefined;
    if (active === undefined) return;
    const delta = dragDelta(active, event, input.compositionWidth);
    if (delta.x === 0 && delta.y === 0) return;
    const commands = moveCommands(input.sourceNodes, active.nodeIds, delta);
    if (commands.length > 0)
      input.execute(new BatchCommand("Move selection", commands));
  };
  return { pointerDown, pointerUp };
};

const keyboardHandler =
  (
    selection: ReadonlySet<string>,
    sourceNodes: readonly Node[],
    execute: EditorStore["execute"],
  ) =>
  (event: KeyboardEvent<HTMLElement>) => {
    const directions: Readonly<Record<string, CanvasPoint>> = {
      ArrowLeft: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 },
      ArrowUp: { x: 0, y: -1 },
      ArrowDown: { x: 0, y: 1 },
    };
    const direction = directions[event.key];
    if (direction === undefined || selection.size === 0) return;
    event.preventDefault();
    const amount = event.shiftKey ? 10 : 1;
    const commands = moveCommands(sourceNodes, [...selection], {
      x: direction.x * amount,
      y: direction.y * amount,
    });
    if (commands.length > 0)
      execute(new BatchCommand("Nudge selection", commands));
  };

export const CanvasStage = ({ compositionId, frame }: CanvasStageProps) => {
  const project = useEditorStore((state) => state.project);
  const selection = useEditorStore((state) => state.selection);
  const setSelection = useEditorStore((state) => state.setSelection);
  const execute = useEditorStore((state) => state.execute);
  const value = evaluateFrame({ project, compositionId, frame });
  const sourceNodes =
    project.scenes.find(({ id }) => id === value.scene.id)?.nodes ?? [];
  const pointer = usePointerDrag({
    selection,
    sourceNodes,
    compositionWidth: value.width,
    setSelection,
    execute,
  });
  return (
    <main
      className="canvas-workspace"
      aria-label="画布"
      tabIndex={0}
      onClick={(event) => {
        const nodeId = nodeIdFromTarget(event.target);
        setSelection(
          nodeId === undefined
            ? new Set()
            : selectedAfterClick(selection, nodeId, event.shiftKey),
        );
      }}
      onKeyDown={keyboardHandler(selection, sourceNodes, execute)}
      onPointerDown={pointer.pointerDown}
      onPointerUp={pointer.pointerUp}
    >
      <div className="canvas-toolbar">
        <span>适合画布</span>
        <span>
          {String(Math.round((frame / Math.max(1, value.totalFrames)) * 100))}%
          时间
        </span>
      </div>
      <div
        className="canvas-stage-frame"
        style={{
          aspectRatio: `${String(value.width)} / ${String(value.height)}`,
        }}
      >
        <SvgComposition
          value={value}
          mode="editor"
          selectedNodeIds={selection}
        />
        <SelectionOverlay value={value} selectedNodeIds={selection} />
      </div>
    </main>
  );
};
