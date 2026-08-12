export const apiPackageVersion = "0.0.0" as const;

export { buildApp, type AppDependencies } from "./app.js";
export {
  createAiDependencies,
  type AiDependencies,
} from "./ai/ai-dependencies.js";
export { AssetService, AssetRejectedError } from "./assets/asset-service.js";
export { InMemoryAssetStore, S3AssetStore } from "./assets/asset-store.js";
export { loadConfig, type AppConfig } from "./config.js";
export { AppError, type ApiErrorCode } from "./http/error-handler.js";
export {
  PostgresProjectRepository,
  ProjectPersistenceError,
  projectContentHash,
  type ProjectRepository,
} from "./projects/project-repository.js";
export { ProjectService } from "./projects/project-service.js";
export { PostgresRenderRepository } from "./renders/render-repository.js";
export { RenderService } from "./renders/render-service.js";
export * from "./renders/render-types.js";
