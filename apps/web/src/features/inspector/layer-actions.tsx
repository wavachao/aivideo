import {
  DeleteNodeCommand,
  DuplicateNodeCommand,
  MoveNodeLayerCommand,
  SetNodeFlagsCommand,
  type EditorStore,
} from "@scenesvg/editor-store";
import type { Node, Project, Scene } from "@scenesvg/schema";

interface LayerActionsProps {
  readonly project: Project;
  readonly scene: Scene;
  readonly selection: ReadonlySet<string>;
  readonly execute: EditorStore["execute"];
  readonly setSelection: EditorStore["setSelection"];
}

const nextCopyId = (project: Project): string => {
  const ids = new Set(
    project.scenes.flatMap(({ nodes }) => nodes.map(({ id }) => id)),
  );
  let index = 1;
  while (ids.has(`copy-${String(index)}`)) index += 1;
  return `copy-${String(index)}`;
};

const selectionAfterClick = (
  selection: ReadonlySet<string>,
  nodeId: string,
  additive: boolean,
) => {
  const next = additive ? new Set(selection) : new Set<string>();
  if (additive && next.has(nodeId)) next.delete(nodeId);
  else next.add(nodeId);
  return next;
};

interface ActionBarProps extends LayerActionsProps {
  readonly node: Node;
  readonly index: number;
}

const OrderActions = ({ scene, node, index, execute }: ActionBarProps) => (
  <>
    <button
      type="button"
      aria-label="上移图层"
      disabled={index === 0 || node.locked === true}
      onClick={() => {
        execute(new MoveNodeLayerCommand(scene.id, node.id, -1));
      }}
    >
      ↑
    </button>
    <button
      type="button"
      aria-label="下移图层"
      disabled={index === scene.nodes.length - 1 || node.locked === true}
      onClick={() => {
        execute(new MoveNodeLayerCommand(scene.id, node.id, 1));
      }}
    >
      ↓
    </button>
  </>
);

const StateActions = ({ node, execute }: ActionBarProps) => (
  <>
    <button
      type="button"
      aria-label={node.locked === true ? "解锁图层" : "锁定图层"}
      onClick={() => {
        execute(
          new SetNodeFlagsCommand(node.id, { locked: node.locked !== true }),
        );
      }}
    >
      {node.locked === true ? "解锁" : "锁定"}
    </button>
    <button
      type="button"
      aria-label={node.hidden === true ? "显示图层" : "隐藏图层"}
      onClick={() => {
        execute(
          new SetNodeFlagsCommand(node.id, { hidden: node.hidden !== true }),
        );
      }}
    >
      {node.hidden === true ? "显示" : "隐藏"}
    </button>
  </>
);

const LifecycleActions = ({
  project,
  scene,
  node,
  execute,
  setSelection,
}: ActionBarProps) => (
  <>
    <button
      type="button"
      aria-label="复制图层"
      disabled={node.locked === true}
      onClick={() => {
        const copyId = nextCopyId(project);
        execute(new DuplicateNodeCommand(scene.id, node.id, copyId));
        setSelection(new Set([copyId]));
      }}
    >
      复制
    </button>
    <button
      type="button"
      aria-label="删除图层"
      disabled={node.locked === true}
      onClick={() => {
        execute(new DeleteNodeCommand(scene.id, node.id));
        setSelection(new Set());
      }}
    >
      删除
    </button>
  </>
);

const ActionBar = (props: ActionBarProps) => (
  <div className="layer-action-bar">
    <OrderActions {...props} />
    <StateActions {...props} />
    <LifecycleActions {...props} />
  </div>
);

export const LayerActions = (props: LayerActionsProps) => {
  const selected =
    props.selection.size === 1
      ? props.scene.nodes.find(({ id }) => props.selection.has(id))
      : undefined;
  const index =
    selected === undefined ? -1 : props.scene.nodes.indexOf(selected);
  return (
    <section className="inspector-section layer-section">
      <h2>图层</h2>
      <ol className="layer-list">
        {props.scene.nodes.map((node) => (
          <li key={node.id}>
            <button
              type="button"
              aria-label={`选择图层 ${node.name ?? node.type}`}
              aria-pressed={props.selection.has(node.id)}
              onClick={(event) => {
                props.setSelection(
                  selectionAfterClick(props.selection, node.id, event.shiftKey),
                );
              }}
            >
              <span>{node.name ?? node.type}</span>
              <small>{node.hidden === true ? "隐藏" : node.type}</small>
            </button>
          </li>
        ))}
      </ol>
      {selected === undefined ? null : (
        <ActionBar {...props} node={selected} index={index} />
      )}
    </section>
  );
};
