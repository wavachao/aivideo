import { connect } from "node:net";

import { S3Client } from "@aws-sdk/client-s3";
import { PgBoss } from "pg-boss";

import { createAiDependencies } from "./ai/ai-dependencies.js";
import { createConfiguredAiProvider } from "./ai/configured-provider.js";
import { buildApp } from "./app.js";
import { AssetService } from "./assets/asset-service.js";
import { S3AssetStore } from "./assets/asset-store.js";
import { loadConfig } from "./config.js";
import { createDatabaseClient } from "./db/client.js";
import { PostgresProjectRepository } from "./projects/project-repository.js";
import { ProjectService } from "./projects/project-service.js";
import { PostgresRenderRepository } from "./renders/render-repository.js";
import { createRenderQueue } from "./renders/render-queue.js";
import { RenderService } from "./renders/render-service.js";
import type { DependencyCheck } from "./routes/health.js";

const tcpCheck = (value: string, defaultPort: number): DependencyCheck => {
  const url = new URL(value);
  const port = url.port === "" ? defaultPort : Number(url.port);
  return () =>
    new Promise((resolve, reject) => {
      const socket = connect({ host: url.hostname, port });
      socket.setTimeout(1_500);
      socket.once("connect", () => {
        socket.destroy();
        resolve();
      });
      socket.once("error", reject);
      socket.once("timeout", () => {
        socket.destroy();
        reject(new Error("Dependency readiness timed out."));
      });
    });
};

const config = loadConfig(process.env);
const database = createDatabaseClient(config.databaseUrl);
const objectClient = new S3Client({
  endpoint: config.objectStoreEndpoint,
  forcePathStyle: true,
  region: "us-east-1",
  credentials: {
    accessKeyId: config.objectStoreAccessKey,
    secretAccessKey: config.objectStoreSecretKey,
  },
});
const projectRepository = new PostgresProjectRepository(database);
const renderBoss = await new PgBoss(config.databaseUrl).start();
await renderBoss.createQueue("render-job");
const projects = new ProjectService(projectRepository);
const assetStore = new S3AssetStore(objectClient, config.objectStoreBucket);
const installedFonts = new Set(["Inter", "IBM Plex Mono", "Georgia"]);
const app = buildApp({
  health: {
    database: () => database.pool.query("select 1").then(() => undefined),
    objectStore: tcpCheck(config.objectStoreEndpoint, 9000),
  },
  projects,
  ai: createAiDependencies(createConfiguredAiProvider(config.ai), projects),
  assets: new AssetService(assetStore),
  renders: new RenderService(
    new PostgresRenderRepository(database),
    projectRepository,
    {
      availableAssetIds: async (project) => {
        const entries = await Promise.all(
          project.assets.map(async (asset) => {
            const suffix =
              asset.mediaType === "image/svg+xml" ? "asset.svg" : "asset";
            const exists = await assetStore.has(
              `render/${asset.sha256}/${suffix}`,
            );
            return exists ? asset.id : undefined;
          }),
        );
        return new Set(entries.filter((id): id is string => id !== undefined));
      },
      availableFontFamilies: (project) =>
        new Set(
          Object.values(project.brand.fonts).filter((font) =>
            installedFonts.has(font),
          ),
        ),
    },
    "scenesvg-engine-0.0.0",
    createRenderQueue(renderBoss),
  ),
  close: async () => {
    await renderBoss.stop({ graceful: true });
    await database.close();
    objectClient.destroy();
  },
});

await app.listen({ host: config.host, port: config.port });
