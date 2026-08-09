import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";

import { AppError } from "../http/error-handler.js";
import type { ProjectService } from "../projects/project-service.js";

const WorkspaceSchema = z.string().min(1).max(120);
const ParamsSchema = z.object({ id: z.string().min(1).max(200) });
const CreateBodySchema = z.object({ project: z.unknown() }).strict();
const PatchBodySchema = z
  .object({
    baseRevision: z.number().int().min(0),
    project: z.unknown(),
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

export const registerProjectRoutes = (
  app: FastifyInstance,
  service: ProjectService,
) => {
  app.post("/v1/projects", async (request, reply) => {
    const body = parse(CreateBodySchema, request.body);
    const response = await service.create(workspaceId(request), body.project);
    return reply.status(201).send(response);
  });
  app.get("/v1/projects/:id", async (request) => {
    const params = parse(ParamsSchema, request.params);
    return service.get(workspaceId(request), params.id);
  });
  app.patch("/v1/projects/:id", async (request) => {
    const params = parse(ParamsSchema, request.params);
    const body = parse(PatchBodySchema, request.body);
    return service.save({
      workspaceId: workspaceId(request),
      projectId: params.id,
      baseRevision: body.baseRevision,
      project: body.project,
    });
  });
};
