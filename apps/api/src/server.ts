import { connect } from "node:net";

import { S3Client } from "@aws-sdk/client-s3";
import { FakeAiProvider } from "@scenesvg/ai-core";

import { createAiDependencies } from "./ai/ai-dependencies.js";
import { buildApp } from "./app.js";
import { AssetService } from "./assets/asset-service.js";
import { S3AssetStore } from "./assets/asset-store.js";
import { loadConfig } from "./config.js";
import { createDatabaseClient } from "./db/client.js";
import { PostgresProjectRepository } from "./projects/project-repository.js";
import { ProjectService } from "./projects/project-service.js";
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
const projects = new ProjectService(new PostgresProjectRepository(database));
const app = buildApp({
  health: {
    database: () => database.pool.query("select 1").then(() => undefined),
    objectStore: tcpCheck(config.objectStoreEndpoint, 9000),
  },
  projects,
  ai: createAiDependencies(
    new FakeAiProvider(),
    async (workspaceId, projectId) => {
      await projects.get(workspaceId, projectId);
    },
  ),
  assets: new AssetService(
    new S3AssetStore(objectClient, config.objectStoreBucket),
  ),
  close: async () => {
    await database.close();
    objectClient.destroy();
  },
});

await app.listen({ host: config.host, port: config.port });
