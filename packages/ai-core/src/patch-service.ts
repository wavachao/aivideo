import { createHash } from "node:crypto";

import { AiPatchSchema, type AiPatch, type Project } from "@scenesvg/schema";

import { applyPatch } from "./apply-patch.js";
import type { AiProvider } from "./provider.js";
import {
  PatchSecurityError,
  validatePatchScope,
} from "./validate-patch-scope.js";

const PATCH_TTL_MS = 10 * 60 * 1_000;

export interface StoredPatchPreview {
  readonly patchId: string;
  readonly workspaceId: string;
  readonly projectId: string;
  readonly patch: AiPatch;
  readonly expiresAt: number;
  readonly contentHash: string;
}

export interface PatchPreviewStore {
  save(preview: StoredPatchPreview): Promise<void>;
  read(patchId: string): Promise<StoredPatchPreview | undefined>;
}

export class InMemoryPatchPreviewStore implements PatchPreviewStore {
  readonly #previews = new Map<string, StoredPatchPreview>();

  save(preview: StoredPatchPreview): Promise<void> {
    if (this.#previews.has(preview.patchId))
      return Promise.reject(new PatchSecurityError("PATCH_TAMPERED"));
    this.#previews.set(preview.patchId, structuredClone(preview));
    return Promise.resolve();
  }

  read(patchId: string): Promise<StoredPatchPreview | undefined> {
    const preview = this.#previews.get(patchId);
    return Promise.resolve(
      preview === undefined ? undefined : structuredClone(preview),
    );
  }
}

const canonical = (value: unknown): string => {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  return `{${Object.entries(value)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, entry]) => `${JSON.stringify(key)}:${canonical(entry)}`)
    .join(",")}}`;
};

const contentHash = (value: unknown): string =>
  createHash("sha256").update(canonical(value)).digest("hex");

export interface PatchChange {
  readonly targetId: string;
  readonly property: string;
  readonly operation: "add" | "remove" | "replace";
}

const changesFor = (patch: AiPatch): readonly PatchChange[] =>
  patch.operations.map((operation) => {
    const segments = operation.path.split("/").slice(1);
    return {
      targetId: String(segments[3] ?? segments[1]),
      property: String(segments.at(-1)),
      operation: operation.op,
    };
  });

export interface PatchPreviewInput {
  readonly workspaceId: string;
  readonly project: Project;
  readonly instruction: string;
  readonly baseRevision: number;
  readonly targetIds: readonly string[];
}

export class PatchService {
  constructor(
    private readonly provider: AiProvider,
    private readonly store: PatchPreviewStore,
    private readonly now: () => number = Date.now,
  ) {}

  async preview(input: PatchPreviewInput) {
    if (input.project.revision !== input.baseRevision)
      throw new PatchSecurityError("PROJECT_REVISION_CONFLICT");
    const output = await this.provider.generatePatch({
      project: input.project,
      instruction: input.instruction,
      baseRevision: input.baseRevision,
      targetIds: input.targetIds,
    });
    const parsed = AiPatchSchema.safeParse(output);
    if (!parsed.success) throw new PatchSecurityError("AI_OUTPUT_INVALID");
    try {
      const validated = validatePatchScope({
        project: input.project,
        patch: parsed.data,
        allowedTargetIds: new Set(input.targetIds),
        baseRevision: input.baseRevision,
      });
      applyPatch({ project: input.project, patch: validated });
    } catch (error) {
      if (error instanceof PatchSecurityError)
        throw new PatchSecurityError("AI_OUTPUT_INVALID");
      throw error;
    }
    const expiresAt = this.now() + PATCH_TTL_MS;
    const hash = contentHash({
      workspaceId: input.workspaceId,
      projectId: input.project.id,
      patch: parsed.data,
      expiresAt,
    });
    const patchId = `patch_${hash.slice(0, 24)}`;
    const patch: AiPatch = { ...parsed.data, id: patchId };
    const preview: StoredPatchPreview = {
      patchId,
      workspaceId: input.workspaceId,
      projectId: input.project.id,
      patch,
      expiresAt,
      contentHash: contentHash(patch),
    };
    await this.store.save(preview);
    return { patchId, expiresAt, changes: changesFor(patch), warnings: [] };
  }

  async apply(input: {
    readonly workspaceId: string;
    readonly project: Project;
    readonly patchId: string;
  }) {
    const preview = await this.store.read(input.patchId);
    if (preview === undefined) throw new PatchSecurityError("PATCH_NOT_FOUND");
    if (
      preview.workspaceId !== input.workspaceId ||
      preview.projectId !== input.project.id
    )
      throw new PatchSecurityError("PATCH_NOT_FOUND");
    if (this.now() >= preview.expiresAt)
      throw new PatchSecurityError("PATCH_EXPIRED");
    if (preview.contentHash !== contentHash(preview.patch))
      throw new PatchSecurityError("PATCH_TAMPERED");
    const validated = validatePatchScope({
      project: input.project,
      patch: preview.patch,
      allowedTargetIds: new Set(preview.patch.targetIds),
      baseRevision: preview.patch.baseRevision,
    });
    return {
      project: applyPatch({ project: input.project, patch: validated }),
      changes: changesFor(preview.patch),
      warnings: [] as readonly string[],
    };
  }
}
