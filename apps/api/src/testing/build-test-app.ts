import { buildApp } from "../app.js";
import type { HealthDependencies } from "../routes/health.js";

const ready = () => Promise.resolve();

export const buildTestApp = async (
  overrides: Partial<HealthDependencies> = {},
) => {
  const app = buildApp({
    health: {
      database: overrides.database ?? ready,
      objectStore: overrides.objectStore ?? ready,
    },
  });
  app.post(
    "/testing/echo",
    {
      schema: {
        body: {
          type: "object",
          additionalProperties: false,
          required: ["name"],
          properties: { name: { type: "string" } },
        },
      },
    },
    (request) => request.body,
  );
  app.get("/testing/internal", () => {
    throw new Error("sensitive script content");
  });
  await app.ready();
  return app;
};
