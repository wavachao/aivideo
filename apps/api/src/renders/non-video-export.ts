import { ProjectSchema, type Project } from "@scenesvg/schema";
import { renderStaticSvg } from "@scenesvg/svg-renderer";
import { evaluateFrame } from "@scenesvg/timeline";

type NonVideoFormat = "png" | "svg" | "json";

export interface TextArtifact {
  readonly filename: string;
  readonly contentType: "image/svg+xml" | "application/json";
  readonly text: string;
}

export const safeArtifactFilename = (
  projectId: string,
  format: NonVideoFormat,
  frame?: number,
): string => {
  const basename = projectId
    .replaceAll(/[^A-Za-z0-9_-]+/gu, "-")
    .replaceAll(/^-+|-+$/gu, "")
    .slice(0, 96);
  const safeBase = basename === "" ? "scenesvg-project" : basename;
  const suffix = frame === undefined ? "" : `-frame-${String(frame)}`;
  return `${safeBase}${suffix}.${format}`;
};

export const createProjectJsonArtifact = (input: Project): TextArtifact => {
  const project = ProjectSchema.parse(input);
  return {
    filename: safeArtifactFilename(project.id, "json"),
    contentType: "application/json",
    text: JSON.stringify(project, null, 2),
  };
};

interface StaticSvgInput {
  readonly project: Project;
  readonly compositionId: string;
  readonly frame: number;
}

export const createStaticSvgArtifact = (
  input: StaticSvgInput,
): TextArtifact => {
  const project = ProjectSchema.parse(input.project);
  const evaluated = evaluateFrame({
    project,
    compositionId: input.compositionId,
    frame: input.frame,
  });
  return {
    filename: safeArtifactFilename(project.id, "svg", input.frame),
    contentType: "image/svg+xml",
    text: renderStaticSvg(evaluated),
  };
};
