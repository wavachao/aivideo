import { connect } from "node:net";

import { buildApp } from "./app.js";
import { loadConfig } from "./config.js";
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
const app = buildApp({
  health: {
    database: tcpCheck(config.databaseUrl, 5432),
    objectStore: tcpCheck(config.objectStoreEndpoint, 9000),
  },
});

await app.listen({ host: config.host, port: config.port });
