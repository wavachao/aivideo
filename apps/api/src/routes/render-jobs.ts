import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";

import { AppError } from "../http/error-handler.js";
import type { RenderService } from "../renders/render-service.js";

const WorkspaceSchema = z.string().regex(/^[A-Za-z0-9_-]{1,120}$/u);
const ParamsSchema = z.object({ id: z.string().min(1).max(200) }).strict();
const CancelParamsSchema = z
  .object({ "*": z.string().regex(/^render_[a-f0-9]{24}:cancel$/u) })
  .strict()
  .transform((value) => value["*"].slice(0, -":cancel".length));
const CreateBodySchema = z
  .object({
    projectId: z.string().min(1).max(128),
    revision: z.number().int().nonnegative(),
    compositionId: z.string().min(1).max(128),
    preset: z.unknown(),
  })
  .strict();
const EmptyBodySchema = z.object({}).strict();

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

export const registerRenderJobRoutes = (
  app: FastifyInstance,
  service: RenderService,
) => {
  app.post("/v1/render-jobs", async (request, reply) => {
    const result = await service.create({
      workspaceId: workspaceId(request),
      ...parse(CreateBodySchema, request.body),
    });
    return reply.status(result.created ? 202 : 200).send(result);
  });
  app.get("/v1/render-jobs/:id", async (request) => {
    const { id } = parse(ParamsSchema, request.params);
    return service.get(workspaceId(request), id);
  });
  app.post("/v1/render-jobs/*", async (request) => {
    const id = parse(CancelParamsSchema, request.params);
    parse(EmptyBodySchema, request.body ?? {});
    return service.cancel(workspaceId(request), id);
  });
};
