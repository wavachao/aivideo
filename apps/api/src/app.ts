import multipart from "@fastify/multipart";
import fastify, { LogController, type FastifyInstance } from "fastify";

import type { AssetService } from "./assets/asset-service.js";
import type { AiDependencies } from "./ai/ai-dependencies.js";
import { registerErrorHandler } from "./http/error-handler.js";
import {
  createRequestIdFactory,
  registerRequestContext,
} from "./http/request-context.js";
import {
  registerHealthRoutes,
  type HealthDependencies,
} from "./routes/health.js";
import { registerAssetRoutes } from "./routes/assets.js";
import { registerAiPatchRoutes } from "./routes/ai-patches.js";
import { registerProjectRoutes } from "./routes/projects.js";
import { registerRenderJobRoutes } from "./routes/render-jobs.js";
import { registerSceneRoutes } from "./routes/scenes.js";
import { registerStoryPlanRoutes } from "./routes/story-plan.js";
import type { ProjectService } from "./projects/project-service.js";
import type { RenderService } from "./renders/render-service.js";

export interface AppDependencies {
  readonly health: HealthDependencies;
  readonly projects?: ProjectService;
  readonly close?: () => Promise<void>;
  readonly assets?: AssetService;
  readonly ai?: AiDependencies;
  readonly renders?: RenderService;
}

export const buildApp = (dependencies: AppDependencies): FastifyInstance => {
  const app = fastify({
    genReqId: createRequestIdFactory(),
    logController: new LogController({ disableRequestLogging: true }),
    logger: false,
  });
  registerRequestContext(app);
  registerErrorHandler(app);
  registerHealthRoutes(app, dependencies.health);
  if (dependencies.assets !== undefined) {
    void app.register(multipart, {
      limits: { files: 1, fileSize: 100 * 1024 * 1024 },
    });
    registerAssetRoutes(app, dependencies.assets);
  }
  if (dependencies.projects !== undefined)
    registerProjectRoutes(app, dependencies.projects);
  if (dependencies.ai !== undefined)
    registerStoryPlanRoutes(app, dependencies.ai.storyPlans);
  if (dependencies.ai !== undefined)
    registerSceneRoutes(app, dependencies.ai.scenes);
  if (dependencies.ai !== undefined)
    registerAiPatchRoutes(app, dependencies.ai.patches);
  if (dependencies.renders !== undefined)
    registerRenderJobRoutes(app, dependencies.renders);
  if (dependencies.close !== undefined)
    app.addHook("onClose", dependencies.close);
  return app;
};
