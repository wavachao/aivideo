import { describe, expect, it, vi } from "vitest";

import {
  RenderJobExecutionError,
  createRenderJobHandler,
  type RenderJobDependencies,
  type RenderStage,
} from "./render-job-handler.js";

const stages: readonly RenderStage[] = [
  "load",
  "precheck",
  "frames",
  "encode",
  "upload",
  "finalize",
];

const dependencies = (
  overrides: Partial<RenderJobDependencies> = {},
): RenderJobDependencies => ({
  load: vi.fn(() => Promise.resolve({ revisionId: "revision-1" })),
  precheck: vi.fn(() => Promise.resolve()),
  captureFrames: vi.fn(() => Promise.resolve(["frame-0.png"])),
  encode: vi.fn(() => Promise.resolve("/tmp/video.mp4")),
  upload: vi.fn(() =>
    Promise.resolve({ key: "artifacts/job-1.mp4", sha256: "abc" }),
  ),
  verifyArtifact: vi.fn(() => Promise.resolve(true)),
  finalize: vi.fn(() => Promise.resolve()),
  existingArtifact: vi.fn(() => Promise.resolve(null)),
  createTempDirectory: vi.fn(() => Promise.resolve("/tmp/scenesvg-job-1")),
  removeTempDirectory: vi.fn(() => Promise.resolve()),
  setProgress: vi.fn(() => Promise.resolve()),
  isCancellationRequested: vi.fn(() => Promise.resolve(false)),
  ...overrides,
});

describe("render job handler", () => {
  it("runs every durable stage and finalizes only after artifact verification", async () => {
    const events: string[] = [];
    const deps = dependencies({
      setProgress: vi.fn((_jobId: string, stage: RenderStage) => {
        events.push(stage);
        return Promise.resolve();
      }),
      verifyArtifact: vi.fn(() => {
        events.push("verified");
        return Promise.resolve(true);
      }),
      finalize: vi.fn(() => {
        events.push("finalized");
        return Promise.resolve();
      }),
    });

    await createRenderJobHandler(deps)({ id: "job-1", attempt: 0 });

    expect(events).toEqual([...stages, "verified", "finalized"]);
  });

  it.each(["frames", "encode", "upload"] as const)(
    "records a stable failure when %s fails",
    async (stage) => {
      const failure = new RenderJobExecutionError(
        "TRANSIENT_RENDER_FAILURE",
        true,
      );
      const overrides: Partial<RenderJobDependencies> =
        stage === "frames"
          ? { captureFrames: vi.fn(() => Promise.reject(failure)) }
          : stage === "encode"
            ? { encode: vi.fn(() => Promise.reject(failure)) }
            : { upload: vi.fn(() => Promise.reject(failure)) };
      const removeTempDirectory = vi.fn(() => Promise.resolve());
      const deps = dependencies({ ...overrides, removeTempDirectory });

      await expect(
        createRenderJobHandler(deps)({ id: "job-1", attempt: 0 }),
      ).rejects.toMatchObject({ code: "TRANSIENT_RENDER_FAILURE" });
      expect(removeTempDirectory).toHaveBeenCalledWith("/tmp/scenesvg-job-1");
    },
  );

  it.each(stages)("cancels before or after %s", async (cancelStage) => {
    let current: RenderStage | null = null;
    const deps = dependencies({
      setProgress: vi.fn((_jobId: string, stage: RenderStage) => {
        current = stage;
        return Promise.resolve();
      }),
      isCancellationRequested: vi.fn(() =>
        Promise.resolve(current === cancelStage),
      ),
    });

    await expect(
      createRenderJobHandler(deps)({ id: "job-1", attempt: 0 }),
    ).rejects.toMatchObject({ code: "RENDER_CANCELLED", retryable: false });
  });

  it("permits two transient retries and rejects deterministic retries", async () => {
    const handler = createRenderJobHandler(dependencies());
    await expect(
      handler(
        { id: "job-1", attempt: 2 },
        new RenderJobExecutionError("IO_TIMEOUT", true),
      ),
    ).resolves.toBeUndefined();
    await expect(
      handler(
        { id: "job-1", attempt: 3 },
        new RenderJobExecutionError("IO_TIMEOUT", true),
      ),
    ).rejects.toMatchObject({ code: "RETRY_LIMIT_EXCEEDED" });
    await expect(
      handler(
        { id: "job-1", attempt: 1 },
        new RenderJobExecutionError("MISSING_FONT", false),
      ),
    ).rejects.toMatchObject({ code: "MISSING_FONT", retryable: false });
  });

  it("finalizes an existing verified artifact without duplicate work", async () => {
    const captureFrames = vi.fn(() => Promise.resolve(["frame-0.png"]));
    const upload = vi.fn(() =>
      Promise.resolve({ key: "artifacts/job-1.mp4", sha256: "abc" }),
    );
    const finalize = vi.fn(() => Promise.resolve());
    const deps = dependencies({
      captureFrames,
      upload,
      finalize,
      existingArtifact: vi.fn(() =>
        Promise.resolve({
          key: "artifacts/job-1.mp4",
          sha256: "abc",
        }),
      ),
    });

    await createRenderJobHandler(deps)({ id: "job-1", attempt: 1 });

    expect(captureFrames).not.toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
    expect(finalize).toHaveBeenCalledOnce();
  });

  it("restarts after a simulated capture death and creates one artifact", async () => {
    const captureFrames = vi
      .fn<RenderJobDependencies["captureFrames"]>()
      .mockRejectedValueOnce(
        new RenderJobExecutionError("WORKER_TERMINATED", true),
      )
      .mockResolvedValueOnce(["frame-0.png"]);
    const upload = vi.fn(() =>
      Promise.resolve({ key: "artifacts/job-1.mp4", sha256: "abc" }),
    );
    const removeTempDirectory = vi.fn(() => Promise.resolve());
    const deps = dependencies({
      captureFrames,
      upload,
      removeTempDirectory,
    });
    const handler = createRenderJobHandler(deps);

    await expect(handler({ id: "job-1", attempt: 0 })).rejects.toMatchObject({
      code: "WORKER_TERMINATED",
    });
    await handler({ id: "job-1", attempt: 1 });

    expect(upload).toHaveBeenCalledOnce();
    expect(removeTempDirectory).toHaveBeenCalledTimes(2);
  });
});
