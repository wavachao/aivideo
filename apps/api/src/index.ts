export const apiPackageVersion = "0.0.0" as const;

export { buildApp, type AppDependencies } from "./app.js";
export { loadConfig, type AppConfig } from "./config.js";
export { AppError, type ApiErrorCode } from "./http/error-handler.js";
export {
  PostgresProjectRepository,
  ProjectPersistenceError,
  projectContentHash,
  type ProjectRepository,
} from "./projects/project-repository.js";
export { ProjectService } from "./projects/project-service.js";
