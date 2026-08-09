import type { FastifyInstance } from "fastify";

import { AppError } from "../http/error-handler.js";

export type DependencyCheck = () => Promise<void>;

export interface HealthDependencies {
  readonly database: DependencyCheck;
  readonly objectStore: DependencyCheck;
}

export const registerHealthRoutes = (
  app: FastifyInstance,
  dependencies: HealthDependencies,
) => {
  app.get("/health/live", () => ({ status: "ok" }));
  app.get("/health/ready", async () => {
    try {
      await Promise.all([dependencies.database(), dependencies.objectStore()]);
      return { status: "ready" };
    } catch {
      throw new AppError(
        503,
        "DEPENDENCY_UNAVAILABLE",
        "A required service is unavailable.",
      );
    }
  });
};
