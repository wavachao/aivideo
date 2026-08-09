import { StoryPlanSchema } from "@scenesvg/schema";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";

import type { SceneGenerationCoordinator } from "../ai/ai-dependencies.js";
import { AppError } from "../http/error-handler.js";

const ParamsSchema = z.object({ id: z.string().min(1).max(200) }).strict();
const WorkspaceSchema = z.string().regex(/^[A-Za-z0-9_-]{1,120}$/u);
const BodySchema = z
  .object({
    baseRevision: z.number().int().nonnegative(),
    confirmed: z.literal(true),
    storyPlan: StoryPlanSchema,
  })
  .strict();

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

export const registerSceneRoutes = (
  app: FastifyInstance,
  service: SceneGenerationCoordinator,
) => {
  app.post("/v1/projects/:id/scenes::generate", async (request) => {
    const params = parse(ParamsSchema, request.params);
    const body = parse(BodySchema, request.body);
    return service.generate({
      workspaceId: workspaceId(request),
      projectId: params.id,
      baseRevision: body.baseRevision,
      storyPlan: body.storyPlan,
    });
  });
};
