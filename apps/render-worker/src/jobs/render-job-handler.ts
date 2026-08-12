import type { StoredArtifact } from "../storage/artifact-store.js";
import { RENDER_STAGE_PERCENT, type RenderStage } from "./progress.js";

export { type RenderStage } from "./progress.js";

export class RenderJobExecutionError extends Error {
  constructor(
    readonly code: string,
    readonly retryable: boolean,
  ) {
    super(code);
    this.name = "RenderJobExecutionError";
  }
}

export interface RenderJobMessage {
  readonly id: string;
  readonly attempt: number;
}

export interface RenderJobDependencies {
  load(jobId: string): Promise<unknown>;
  precheck(revision: unknown): Promise<void>;
  captureFrames(revision: unknown): Promise<readonly string[]>;
  encode(framePaths: readonly string[]): Promise<string>;
  upload(jobId: string, localPath: string): Promise<StoredArtifact>;
  verifyArtifact(artifact: StoredArtifact): Promise<boolean>;
  finalize(jobId: string, artifact: StoredArtifact): Promise<void>;
  existingArtifact(jobId: string): Promise<StoredArtifact | null>;
  createTempDirectory(jobId: string): Promise<string>;
  removeTempDirectory(path: string): Promise<void>;
  setProgress(
    jobId: string,
    stage: RenderStage,
    percent: number,
  ): Promise<void>;
  isCancellationRequested(jobId: string): Promise<boolean>;
}

const checkCancellation = async (
  dependencies: RenderJobDependencies,
  jobId: string,
) => {
  if (await dependencies.isCancellationRequested(jobId))
    throw new RenderJobExecutionError("RENDER_CANCELLED", false);
};

const enterStage = async (
  dependencies: RenderJobDependencies,
  jobId: string,
  stage: RenderStage,
) => {
  await checkCancellation(dependencies, jobId);
  await dependencies.setProgress(jobId, stage, RENDER_STAGE_PERCENT[stage]);
  await checkCancellation(dependencies, jobId);
};

const finalizeVerifiedArtifact = async (
  dependencies: RenderJobDependencies,
  jobId: string,
  artifact: StoredArtifact,
) => {
  await enterStage(dependencies, jobId, "finalize");
  if (!(await dependencies.verifyArtifact(artifact)))
    throw new RenderJobExecutionError("ARTIFACT_NOT_READABLE", true);
  await dependencies.finalize(jobId, artifact);
};

const validateRetry = (
  message: RenderJobMessage,
  priorError: RenderJobExecutionError | undefined,
) => {
  if (priorError === undefined) return;
  if (!priorError.retryable) throw priorError;
  if (message.attempt > 2)
    throw new RenderJobExecutionError("RETRY_LIMIT_EXCEEDED", false);
};

export const createRenderJobHandler =
  (dependencies: RenderJobDependencies) =>
  async (
    message: RenderJobMessage,
    priorError?: RenderJobExecutionError,
  ): Promise<void> => {
    validateRetry(message, priorError);
    const existing = await dependencies.existingArtifact(message.id);
    if (existing !== null) {
      await finalizeVerifiedArtifact(dependencies, message.id, existing);
      return;
    }

    const tempDirectory = await dependencies.createTempDirectory(message.id);
    try {
      await enterStage(dependencies, message.id, "load");
      const revision = await dependencies.load(message.id);
      await checkCancellation(dependencies, message.id);
      await enterStage(dependencies, message.id, "precheck");
      await dependencies.precheck(revision);
      await checkCancellation(dependencies, message.id);
      await enterStage(dependencies, message.id, "frames");
      const frames = await dependencies.captureFrames(revision);
      await checkCancellation(dependencies, message.id);
      await enterStage(dependencies, message.id, "encode");
      const encoded = await dependencies.encode(frames);
      await checkCancellation(dependencies, message.id);
      await enterStage(dependencies, message.id, "upload");
      const artifact = await dependencies.upload(message.id, encoded);
      await checkCancellation(dependencies, message.id);
      await finalizeVerifiedArtifact(dependencies, message.id, artifact);
    } finally {
      await dependencies.removeTempDirectory(tempDirectory);
    }
  };
