import { ProjectSchema, type Project } from "@scenesvg/schema";

import { EditorStoreError } from "../errors.js";
import type { EditorCommand } from "../history.js";

const isValidOrder = (project: Project, sceneIds: readonly string[]) => {
  const expected = new Set(project.scenes.map(({ id }) => id));
  return (
    sceneIds.length === expected.size &&
    new Set(sceneIds).size === expected.size &&
    sceneIds.every((id) => expected.has(id))
  );
};

export class ReorderScenesCommand implements EditorCommand {
  readonly label = "Reorder scenes";

  constructor(readonly sceneIds: readonly string[]) {}

  apply(project: Project): Project {
    if (!isValidOrder(project, this.sceneIds)) {
      throw new EditorStoreError("SCENE_ORDER_INVALID");
    }
    const byId = new Map(project.scenes.map((scene) => [scene.id, scene]));
    const scenes = this.sceneIds.map((id) => byId.get(id));
    const compositions = project.compositions.map((composition) => ({
      ...composition,
      sceneIds: this.sceneIds.filter((id) => composition.sceneIds.includes(id)),
    }));
    return ProjectSchema.parse({ ...project, scenes, compositions });
  }

  invert(before: Project): EditorCommand {
    return new ReorderScenesCommand(before.scenes.map(({ id }) => id));
  }
}
