import { AiPatchSchema, type AiPatch, type Project } from "@scenesvg/schema";

export type PatchSecurityErrorCode =
  | "AI_OUTPUT_INVALID"
  | "AI_PATCH_OUT_OF_SCOPE"
  | "PROJECT_REVISION_CONFLICT"
  | "PATCH_NOT_FOUND"
  | "PATCH_EXPIRED"
  | "PATCH_TAMPERED";

export class PatchSecurityError extends Error {
  constructor(readonly code: PatchSecurityErrorCode) {
    super(code);
    this.name = "PatchSecurityError";
  }
}

const operationPath = (path: string) => {
  const segments = path.split("/").slice(1);
  const sceneId = segments[1];
  const nodeId = segments[3];
  if (sceneId === undefined)
    throw new PatchSecurityError("AI_PATCH_OUT_OF_SCOPE");
  return { segments, sceneId, nodeId };
};

const sameIds = (left: readonly string[], right: ReadonlySet<string>) =>
  left.length === right.size && left.every((id) => right.has(id));

export interface ValidatedPatch extends AiPatch {
  readonly validated: true;
}

export const validatePatchScope = (input: {
  readonly project: Project;
  readonly patch: AiPatch;
  readonly allowedTargetIds: ReadonlySet<string>;
  readonly baseRevision: number;
}): ValidatedPatch => {
  const result = AiPatchSchema.safeParse(input.patch);
  if (!result.success) throw new PatchSecurityError("AI_OUTPUT_INVALID");
  const patch = result.data;
  if (
    patch.baseRevision !== input.baseRevision ||
    input.project.revision !== input.baseRevision
  )
    throw new PatchSecurityError("PROJECT_REVISION_CONFLICT");
  if (!sameIds(patch.targetIds, input.allowedTargetIds))
    throw new PatchSecurityError("AI_PATCH_OUT_OF_SCOPE");

  for (const operation of patch.operations) {
    const { segments, sceneId, nodeId } = operationPath(operation.path);
    const scene = input.project.scenes.find(({ id }) => id === sceneId);
    if (scene === undefined || scene.locked === true)
      throw new PatchSecurityError("AI_PATCH_OUT_OF_SCOPE");
    const targetId = nodeId ?? sceneId;
    if (!input.allowedTargetIds.has(targetId))
      throw new PatchSecurityError("AI_PATCH_OUT_OF_SCOPE");
    if (nodeId !== undefined) {
      const node = scene.nodes.find(({ id }) => id === nodeId);
      if (node === undefined || node.locked === true)
        throw new PatchSecurityError("AI_PATCH_OUT_OF_SCOPE");
    }
    if (segments[2] === "nodes" && nodeId === undefined)
      throw new PatchSecurityError("AI_PATCH_OUT_OF_SCOPE");
  }
  return { ...patch, validated: true };
};
