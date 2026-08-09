import { ProjectSchema, type Project } from "@scenesvg/schema";

import { EditorStoreError } from "../errors.js";
import type { EditorCommand } from "../history.js";

const durationOf = (project: Project, sceneId: string): number => {
  const scene = project.scenes.find(({ id }) => id === sceneId);
  if (scene === undefined) throw new EditorStoreError("SCENE_NOT_FOUND");
  return scene.durationFrames;
};

export class SetSceneDurationCommand implements EditorCommand {
  readonly label = "Set scene duration";

  constructor(
    readonly sceneId: string,
    readonly durationFrames: number,
  ) {}

  apply(project: Project): Project {
    if (!Number.isInteger(this.durationFrames) || this.durationFrames <= 0) {
      throw new EditorStoreError("SCENE_DURATION_INVALID");
    }
    durationOf(project, this.sceneId);
    const scenes = project.scenes.map((scene) =>
      scene.id === this.sceneId
        ? { ...scene, durationFrames: this.durationFrames }
        : scene,
    );
    return ProjectSchema.parse({ ...project, scenes });
  }

  invert(before: Project): EditorCommand {
    return new SetSceneDurationCommand(
      this.sceneId,
      durationOf(before, this.sceneId),
    );
  }
}
