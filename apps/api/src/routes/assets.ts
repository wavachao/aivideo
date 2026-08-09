import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";

import {
  ASSET_LIMITS,
  AssetRejectedError,
  type AssetService,
} from "../assets/asset-service.js";
import { AppError } from "../http/error-handler.js";

const WorkspaceSchema = z.string().regex(/^[A-Za-z0-9_-]{1,120}$/u);

const workspaceId = (request: FastifyRequest): string => {
  const result = WorkspaceSchema.safeParse(request.headers["x-workspace-id"]);
  if (!result.success)
    throw new AppError(
      400,
      "VALIDATION_FAILED",
      "The request did not match the required format.",
    );
  return result.data;
};

const rejected = (error: unknown): never => {
  if (error instanceof AssetRejectedError)
    throw new AppError(400, "ASSET_REJECTED", "The asset was rejected.", {
      finding: error.finding,
    });
  throw error;
};

export const registerAssetRoutes = (
  app: FastifyInstance,
  service: AssetService,
) => {
  app.post("/v1/assets", async (request, reply) => {
    try {
      const part = await request.file({
        limits: { files: 1, fileSize: ASSET_LIMITS.audioBytes },
      });
      if (part === undefined) throw new AssetRejectedError("ASSET_EMPTY");
      const result = await service.upload({
        workspaceId: workspaceId(request),
        fileName: part.filename,
        mediaType: part.mimetype,
        bytes: await part.toBuffer(),
      });
      return await reply.status(201).send({
        id: result.id,
        kind: result.kind,
        mediaType: result.mediaType,
        byteLength: result.byteLength,
        sha256: result.sha256,
      });
    } catch (error) {
      rejected(error);
    }
  });
};
