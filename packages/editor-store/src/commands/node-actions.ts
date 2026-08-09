import {
  NodeSchema,
  ProjectSchema,
  type Node,
  type Project,
} from "@scenesvg/schema";

import { EditorStoreError } from "../errors.js";
import type { EditorCommand } from "../history.js";

type NodeFlags = Readonly<{
  locked?: boolean;
  hidden?: boolean;
}>;

const restoreProject = (snapshot: Project): EditorCommand => ({
  label: "Restore project",
  apply: () => snapshot,
  invert: (before) => restoreProject(before),
});

const sceneNodes = (project: Project, sceneId: string): readonly Node[] => {
  const scene = project.scenes.find(({ id }) => id === sceneId);
  if (scene === undefined) throw new EditorStoreError("SCENE_NOT_FOUND");
  return scene.nodes;
};

const findNode = (nodes: readonly Node[], nodeId: string): Node => {
  const node = nodes.find(({ id }) => id === nodeId);
  if (node === undefined) throw new EditorStoreError("NODE_NOT_FOUND");
  return node;
};

const findProjectNode = (project: Project, nodeId: string): Node =>
  findNode(
    project.scenes.flatMap(({ nodes }) => nodes),
    nodeId,
  );

const updateSceneNodes = (
  project: Project,
  targetSceneId: string,
  nodes: readonly Node[],
): Project =>
  ProjectSchema.parse({
    ...project,
    scenes: project.scenes.map((scene) =>
      scene.id === targetSceneId ? { ...scene, nodes } : scene,
    ),
  });

const assertEditable = (node: Node): void => {
  if (node.locked === true) throw new EditorStoreError("NODE_LOCKED");
};

export class MoveNodeLayerCommand implements EditorCommand {
  readonly label = "Move node layer";

  constructor(
    readonly sceneId: string,
    readonly nodeId: string,
    readonly offset: -1 | 1,
  ) {}

  apply(project: Project): Project {
    const nodes = [...sceneNodes(project, this.sceneId)];
    const node = findNode(nodes, this.nodeId);
    const from = nodes.indexOf(node);
    assertEditable(node);
    const to = from + this.offset;
    if (to < 0 || to >= nodes.length) return project;
    nodes.splice(from, 1);
    nodes.splice(to, 0, node);
    return updateSceneNodes(project, this.sceneId, nodes);
  }

  invert(before: Project): EditorCommand {
    return restoreProject(before);
  }
}

export class SetNodeFlagsCommand implements EditorCommand {
  readonly label = "Set node flags";

  constructor(
    readonly nodeId: string,
    readonly flags: NodeFlags,
  ) {}

  apply(project: Project): Project {
    const replacement = NodeSchema.parse({
      ...findProjectNode(project, this.nodeId),
      ...this.flags,
    });
    const scenes = project.scenes.map((scene) => ({
      ...scene,
      nodes: scene.nodes.map((node) => {
        if (node.id !== this.nodeId) return node;
        return replacement;
      }),
    }));
    return ProjectSchema.parse({ ...project, scenes });
  }

  invert(before: Project): EditorCommand {
    return restoreProject(before);
  }
}

const copyNode = (node: Node, newId: string): Node => {
  if (node.type !== "chart") return NodeSchema.parse({ ...node, id: newId });
  return NodeSchema.parse({
    ...node,
    id: newId,
    props: {
      ...node.props,
      series: node.props.series.map((series, index) => ({
        ...series,
        id: `${newId}-series-${String(index + 1)}`,
      })),
    },
  });
};

export class DuplicateNodeCommand implements EditorCommand {
  readonly label = "Duplicate node";

  constructor(
    readonly sceneId: string,
    readonly nodeId: string,
    readonly newId: string,
  ) {}

  apply(project: Project): Project {
    const nodes = [...sceneNodes(project, this.sceneId)];
    const node = findNode(nodes, this.nodeId);
    const index = nodes.indexOf(node);
    assertEditable(node);
    if (
      project.scenes.some((scene) =>
        scene.nodes.some(({ id }) => id === this.newId),
      )
    ) {
      throw new EditorStoreError("NODE_ID_CONFLICT");
    }
    nodes.splice(index + 1, 0, copyNode(node, this.newId));
    return updateSceneNodes(project, this.sceneId, nodes);
  }

  invert(before: Project): EditorCommand {
    return restoreProject(before);
  }
}

export class DeleteNodeCommand implements EditorCommand {
  readonly label = "Delete node";

  constructor(
    readonly sceneId: string,
    readonly nodeId: string,
  ) {}

  apply(project: Project): Project {
    const nodes = [...sceneNodes(project, this.sceneId)];
    const node = findNode(nodes, this.nodeId);
    const index = nodes.indexOf(node);
    assertEditable(node);
    nodes.splice(index, 1);
    return updateSceneNodes(project, this.sceneId, nodes);
  }

  invert(before: Project): EditorCommand {
    return restoreProject(before);
  }
}
