import { StoryPlanRequestSchema } from "@scenesvg/ai-core";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";

import type { StoryPlanGenerator } from "../ai/ai-dependencies.js";
import { AppError } from "../http/error-handler.js";

const ParamsSchema = z.object({ id: z.string().min(1).max(200) }).strict();
const WorkspaceSchema = z.string().regex(/^[A-Za-z0-9_-]{1,120}$/u);
const BodySchema = StoryPlanRequestSchema.omit({ projectId: true });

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

const hasInvalidOutputCode = (
  error: unknown,
): error is { readonly code: "AI_OUTPUT_INVALID" } =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  error.code === "AI_OUTPUT_INVALID";

const workspaceId = (request: FastifyRequest): string =>
  parse(WorkspaceSchema, request.headers["x-workspace-id"]);

export const registerStoryPlanRoutes = (
  app: FastifyInstance,
  service: StoryPlanGenerator,
) => {
  app.post("/v1/projects/:id/story-plan::generate", async (request) => {
    const params = parse(ParamsSchema, request.params);
    const body = parse(BodySchema, request.body);
    try {
      return await service.generate({
        ...body,
        projectId: params.id,
        workspaceId: workspaceId(request),
      });
    } catch (error) {
      if (hasInvalidOutputCode(error))
        throw new AppError(
          502,
          "AI_OUTPUT_INVALID",
          "The AI response did not match the required format.",
        );
      throw error;
    }
  });
};
