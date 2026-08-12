import type { PatchSecurityErrorCode } from "@scenesvg/ai-core";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";

import type { PatchCoordinator } from "../ai/ai-dependencies.js";
import { AppError } from "../http/error-handler.js";

const WorkspaceSchema = z.string().regex(/^[A-Za-z0-9_-]{1,120}$/u);
const PreviewParamsSchema = z
  .object({ id: z.string().min(1).max(200) })
  .strict();
const ApplyParamsSchema = z
  .object({
    id: z.string().min(1).max(200),
    "*": z.string().regex(/^patch_[a-f0-9]{24}:apply$/u),
  })
  .strict()
  .transform((value) => ({
    id: value.id,
    patchId: value["*"].slice(0, -":apply".length),
  }));
const PreviewBodySchema = z
  .object({
    baseRevision: z.number().int().nonnegative(),
    targetIds: z.array(z.string().min(1).max(128)).min(1).max(100),
    instruction: z.string().min(1).max(2_000),
  })
  .strict();
const ApplyBodySchema = z.object({}).strict();

const parse = <Output>(schema: z.ZodType<Output>, value: unknown): Output => {
  const result = schema.safeParse(value);
  if (!result.success)
    throw new AppError(
      400,
      "VALIDATION_FAILED",
      "The request did not match the required format.",
    );
  return result.data;
};

const workspaceId = (request: FastifyRequest): string =>
  parse(WorkspaceSchema, request.headers["x-workspace-id"]);

const patchCode = (error: unknown): PatchSecurityErrorCode | undefined => {
  if (typeof error !== "object" || error === null || !("code" in error))
    return undefined;
  const code = error.code;
  if (typeof code !== "string") return undefined;
  const known = new Set<PatchSecurityErrorCode>([
    "AI_OUTPUT_INVALID",
    "AI_PATCH_OUT_OF_SCOPE",
    "PROJECT_REVISION_CONFLICT",
    "PATCH_NOT_FOUND",
    "PATCH_EXPIRED",
    "PATCH_TAMPERED",
  ]);
  return known.has(code as PatchSecurityErrorCode)
    ? (code as PatchSecurityErrorCode)
    : undefined;
};

const mappedPatchError = (error: unknown): never => {
  const code = patchCode(error);
  if (code === "PROJECT_REVISION_CONFLICT")
    throw new AppError(
      409,
      "PROJECT_REVISION_CONFLICT",
      "The project changed since this edit was prepared.",
    );
  if (code === "AI_OUTPUT_INVALID")
    throw new AppError(
      502,
      "AI_OUTPUT_INVALID",
      "The AI response did not match the required format.",
    );
  if (code !== undefined)
    throw new AppError(
      400,
      "AI_PATCH_OUT_OF_SCOPE",
      "The AI edit is no longer valid for this selection.",
    );
  throw error;
};

export const registerAiPatchRoutes = (
  app: FastifyInstance,
  service: PatchCoordinator,
) => {
  app.post("/v1/projects/:id/ai-patches::preview", async (request) => {
    const params = parse(PreviewParamsSchema, request.params);
    const body = parse(PreviewBodySchema, request.body);
    try {
      return await service.preview({
        workspaceId: workspaceId(request),
        projectId: params.id,
        ...body,
      });
    } catch (error) {
      return mappedPatchError(error);
    }
  });
  app.post("/v1/projects/:id/ai-patches/*", async (request) => {
    const params = parse(ApplyParamsSchema, request.params);
    parse(ApplyBodySchema, request.body ?? {});
    try {
      return await service.apply({
        workspaceId: workspaceId(request),
        projectId: params.id,
        patchId: params.patchId,
      });
    } catch (error) {
      return mappedPatchError(error);
    }
  });
};
