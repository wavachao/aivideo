import { PgBoss, type JobWithMetadata } from "pg-boss";

import type { WorkerConfig } from "./config.js";
import {
  createJobTempDirectory,
  removeJobTempDirectory,
  sweepOrphanedJobDirectories,
} from "./jobs/cleanup.js";
import {
  RenderJobExecutionError,
  createRenderJobHandler,
  type RenderJobDependencies,
} from "./jobs/render-job-handler.js";

interface QueueMessage {
  readonly renderJobId: string;
}

export const startRenderWorker = async (
  config: WorkerConfig,
  dependencies: Omit<
    RenderJobDependencies,
    "createTempDirectory" | "removeTempDirectory"
  >,
) => {
  await sweepOrphanedJobDirectories(
    config.tempRoot,
    config.orphanAgeMs,
    Date.now(),
  );
  const boss = await new PgBoss(config.databaseUrl).start();
  await boss.createQueue("render-job");
  const handler = createRenderJobHandler({
    ...dependencies,
    createTempDirectory: (jobId) =>
      createJobTempDirectory(config.tempRoot, jobId),
    removeTempDirectory: removeJobTempDirectory,
  });
  await boss.work<QueueMessage>(
    "render-job",
    {
      batchSize: 1,
      includeMetadata: true,
      localConcurrency: config.concurrency,
    },
    async (jobs) => {
      const job = (jobs as JobWithMetadata<QueueMessage>[])[0];
      if (job === undefined) return;
      try {
        await handler({ id: job.data.renderJobId, attempt: job.retryCount });
      } catch (error) {
        if (error instanceof RenderJobExecutionError && !error.retryable) {
          await boss.cancel("render-job", job.id);
          return;
        }
        throw error;
      }
    },
  );
  return { stop: async () => boss.stop({ graceful: true }) };
};
