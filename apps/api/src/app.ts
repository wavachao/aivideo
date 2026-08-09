import fastify, { type FastifyInstance } from "fastify";

import { registerErrorHandler } from "./http/error-handler.js";
import {
  createRequestIdFactory,
  registerRequestContext,
} from "./http/request-context.js";
import {
  registerHealthRoutes,
  type HealthDependencies,
} from "./routes/health.js";

export interface AppDependencies {
  readonly health: HealthDependencies;
}

export const buildApp = (dependencies: AppDependencies): FastifyInstance => {
  const app = fastify({
    disableRequestLogging: true,
    genReqId: createRequestIdFactory(),
    logger: false,
  });
  registerRequestContext(app);
  registerErrorHandler(app);
  registerHealthRoutes(app, dependencies.health);
  return app;
};
