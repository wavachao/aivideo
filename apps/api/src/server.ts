import { connect } from "node:net";

import { buildApp } from "./app.js";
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
const app = buildApp({
  health: {
    database: () => database.pool.query("select 1").then(() => undefined),
    objectStore: tcpCheck(config.objectStoreEndpoint, 9000),
  },
  projects: new ProjectService(new PostgresProjectRepository(database)),
  close: database.close,
});

await app.listen({ host: config.host, port: config.port });
