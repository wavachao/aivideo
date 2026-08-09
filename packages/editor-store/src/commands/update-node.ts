import { ProjectSchema, type Node, type Project } from "@scenesvg/schema";

import { EditorStoreError } from "../errors.js";
import type { EditorCommand } from "../history.js";

export type NodeUpdater = (node: Node) => Node;

const replaceNode = (
  project: Project,
  nodeId: string,
  update: NodeUpdater,
  allowLocked: boolean,
): Project => {
  const existing = findNode(project, nodeId);
  if (existing.locked === true && !allowLocked) {
    throw new EditorStoreError("NODE_LOCKED");
  }
  const scenes = project.scenes.map((scene) => ({
    ...scene,
    nodes: scene.nodes.map((node) => {
      if (node.id !== nodeId) return node;
      return update(node);
    }),
  }));
  return ProjectSchema.parse({ ...project, scenes });
};

class RestoreNodeCommand implements EditorCommand {
  readonly label = "Restore node";

  constructor(
    private readonly nodeId: string,
    private readonly node: Node,
  ) {}

  apply(project: Project): Project {
    return replaceNode(project, this.nodeId, () => this.node, true);
  }

  invert(before: Project): EditorCommand {
    const current = findNode(before, this.nodeId);
    return new RestoreNodeCommand(this.nodeId, current);
  }
}

const findNode = (project: Project, nodeId: string): Node => {
  for (const scene of project.scenes) {
    const node = scene.nodes.find(({ id }) => id === nodeId);
    if (node !== undefined) return node;
  }
  throw new EditorStoreError("NODE_NOT_FOUND");
};

export class UpdateNodeCommand implements EditorCommand {
  readonly label: string;

  constructor(
    readonly nodeId: string,
    private readonly update: NodeUpdater,
    label = "Update node",
  ) {
    this.label = label;
  }

  apply(project: Project): Project {
    return replaceNode(project, this.nodeId, this.update, false);
  }

  invert(before: Project): EditorCommand {
    return new RestoreNodeCommand(this.nodeId, findNode(before, this.nodeId));
  }
}
