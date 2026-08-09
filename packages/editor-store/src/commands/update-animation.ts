import {
  AnimationTrackSchema,
  NodeSchema,
  type AnimationTrack,
  type Project,
} from "@scenesvg/schema";

import { EditorStoreError } from "../errors.js";
import type { EditorCommand } from "../history.js";
import { UpdateNodeCommand } from "./update-node.js";

const animationsFor = (project: Project, nodeId: string) => {
  for (const scene of project.scenes) {
    const node = scene.nodes.find(({ id }) => id === nodeId);
    if (node !== undefined) return node.animations;
  }
  throw new EditorStoreError("NODE_NOT_FOUND");
};

const validatedTracks = (tracks: readonly AnimationTrack[]) =>
  tracks.map((track) => AnimationTrackSchema.parse(track));

export class SetNodeAnimationsCommand implements EditorCommand {
  readonly label = "Set node animations";

  constructor(
    readonly nodeId: string,
    readonly animations: readonly AnimationTrack[],
  ) {}

  apply(project: Project): Project {
    const tracks = validatedTracks(this.animations);
    return new UpdateNodeCommand(this.nodeId, (node) =>
      NodeSchema.parse({ ...node, animations: tracks }),
    ).apply(project);
  }

  invert(before: Project): EditorCommand {
    return new SetNodeAnimationsCommand(
      this.nodeId,
      animationsFor(before, this.nodeId),
    );
  }
}

const replaceTrack = (
  project: Project,
  nodeId: string,
  index: number,
  replacement: AnimationTrack | undefined,
): Project => {
  const tracks = [...animationsFor(project, nodeId)];
  if (tracks[index] === undefined)
    throw new EditorStoreError("ANIMATION_NOT_FOUND");
  if (replacement === undefined) tracks.splice(index, 1);
  else tracks.splice(index, 1, replacement);
  return new SetNodeAnimationsCommand(nodeId, tracks).apply(project);
};

export class UpdateAnimationTrackCommand implements EditorCommand {
  readonly label = "Update animation";

  constructor(
    readonly nodeId: string,
    readonly index: number,
    readonly track: AnimationTrack,
  ) {}

  apply(project: Project): Project {
    return replaceTrack(project, this.nodeId, this.index, this.track);
  }

  invert(before: Project): EditorCommand {
    return new SetNodeAnimationsCommand(
      this.nodeId,
      animationsFor(before, this.nodeId),
    );
  }
}

export class DuplicateAnimationCommand implements EditorCommand {
  readonly label = "Duplicate animation";

  constructor(
    readonly nodeId: string,
    readonly index: number,
    readonly newId: string,
  ) {}

  apply(project: Project): Project {
    const tracks = [...animationsFor(project, this.nodeId)];
    const track = tracks[this.index];
    if (track === undefined) throw new EditorStoreError("ANIMATION_NOT_FOUND");
    tracks.splice(this.index + 1, 0, { ...track, id: this.newId });
    return new SetNodeAnimationsCommand(this.nodeId, tracks).apply(project);
  }

  invert(before: Project): EditorCommand {
    return new SetNodeAnimationsCommand(
      this.nodeId,
      animationsFor(before, this.nodeId),
    );
  }
}

export class RemoveAnimationCommand implements EditorCommand {
  readonly label = "Remove animation";

  constructor(
    readonly nodeId: string,
    readonly index: number,
  ) {}

  apply(project: Project): Project {
    return replaceTrack(project, this.nodeId, this.index, undefined);
  }

  invert(before: Project): EditorCommand {
    return new SetNodeAnimationsCommand(
      this.nodeId,
      animationsFor(before, this.nodeId),
    );
  }
}
