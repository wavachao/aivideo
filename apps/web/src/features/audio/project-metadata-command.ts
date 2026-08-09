import type { EditorCommand } from "@scenesvg/editor-store";
import { ProjectSchema, type Project } from "@scenesvg/schema";

type Metadata = Pick<Project, "audioTracks" | "captions">;

export class SetProjectMetadataCommand implements EditorCommand {
  readonly label = "Set project metadata";

  constructor(readonly metadata: Metadata) {}

  apply(project: Project): Project {
    return ProjectSchema.parse({ ...project, ...this.metadata });
  }

  invert(before: Project): EditorCommand {
    return new SetProjectMetadataCommand({
      ...(before.audioTracks === undefined
        ? {}
        : { audioTracks: before.audioTracks }),
      ...(before.captions === undefined ? {} : { captions: before.captions }),
    });
  }
}
