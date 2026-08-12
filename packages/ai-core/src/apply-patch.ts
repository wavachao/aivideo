import { ProjectSchema, type Project } from "@scenesvg/schema";

import {
  PatchSecurityError,
  type ValidatedPatch,
} from "./validate-patch-scope.js";

type MutableRecord = Record<string, unknown>;

const mutableRecord = (value: unknown): MutableRecord => {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    throw new PatchSecurityError("AI_PATCH_OUT_OF_SCOPE");
  return value as MutableRecord;
};

const updateRecord = (
  record: MutableRecord,
  key: string,
  operation: ValidatedPatch["operations"][number],
) => {
  if (operation.op === "remove") Reflect.deleteProperty(record, key);
  else record[key] = structuredClone(operation.value);
};

const updateArray = (
  values: unknown[],
  indexText: string | undefined,
  operation: ValidatedPatch["operations"][number],
) => {
  if (indexText === undefined) {
    if (operation.op === "remove") values.splice(0, values.length);
    else {
      if (!Array.isArray(operation.value))
        throw new PatchSecurityError("AI_PATCH_OUT_OF_SCOPE");
      const replacements = structuredClone(operation.value) as unknown[];
      values.splice(0, values.length, ...replacements);
    }
    return;
  }
  const index = Number(indexText);
  if (index > values.length)
    throw new PatchSecurityError("AI_PATCH_OUT_OF_SCOPE");
  if (operation.op === "remove") {
    if (values[index] === undefined)
      throw new PatchSecurityError("AI_PATCH_OUT_OF_SCOPE");
    values.splice(index, 1);
  } else if (operation.op === "add") values.splice(index, 0, operation.value);
  else {
    if (values[index] === undefined)
      throw new PatchSecurityError("AI_PATCH_OUT_OF_SCOPE");
    values[index] = structuredClone(operation.value);
  }
};

const applyOperation = (
  draft: MutableRecord,
  operation: ValidatedPatch["operations"][number],
) => {
  const segments = operation.path.split("/").slice(1);
  const sceneValue = draft["scenes"];
  if (!Array.isArray(sceneValue))
    throw new PatchSecurityError("AI_PATCH_OUT_OF_SCOPE");
  const scenes = sceneValue as unknown[];
  const scene = scenes.find(
    (value) => mutableRecord(value)["id"] === segments[1],
  );
  const sceneRecord = mutableRecord(scene);
  if (segments[2] === "durationFrames") {
    updateRecord(sceneRecord, "durationFrames", operation);
    return;
  }
  const nodeValue = sceneRecord["nodes"];
  if (!Array.isArray(nodeValue))
    throw new PatchSecurityError("AI_PATCH_OUT_OF_SCOPE");
  const nodes = nodeValue as unknown[];
  const node = nodes.find(
    (value) => mutableRecord(value)["id"] === segments[3],
  );
  const nodeRecord = mutableRecord(node);
  if (segments[4] === "props") {
    const property = segments[5];
    if (property === undefined)
      throw new PatchSecurityError("AI_PATCH_OUT_OF_SCOPE");
    updateRecord(mutableRecord(nodeRecord["props"]), property, operation);
    return;
  }
  const animations = nodeRecord["animations"];
  if (!Array.isArray(animations))
    throw new PatchSecurityError("AI_PATCH_OUT_OF_SCOPE");
  updateArray(animations, segments[5], operation);
};

export const applyPatch = (input: {
  readonly project: Project;
  readonly patch: ValidatedPatch;
}): Project => {
  const draft = mutableRecord(structuredClone(input.project));
  try {
    input.patch.operations.forEach((operation) => {
      applyOperation(draft, operation);
    });
    return ProjectSchema.parse(draft);
  } catch (error) {
    if (error instanceof PatchSecurityError) throw error;
    throw new PatchSecurityError("AI_PATCH_OUT_OF_SCOPE");
  }
};
