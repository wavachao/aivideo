import { createMinimalProject } from "@scenesvg/test-fixtures";
import { describe, expect, it, vi } from "vitest";

import {
  cancelVideo,
  loadRenderJob,
  queueVideo,
  renderSnapshot,
} from "./export-api-client.js";

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

describe("export API client", () => {
  it("queues a project revision and validates the returned job", async () => {
    const request = vi.fn(() =>
      Promise.resolve(jsonResponse({ job: { id: "job-1" } }, 202)),
    );
    await expect(
      queueVideo(
        createMinimalProject(),
        "composition-1",
        {
          format: "mp4",
          resolution: 1080,
          fps: 30,
          transparent: false,
          frame: 0,
        },
        request,
      ),
    ).resolves.toBe("job-1");
    expect(request).toHaveBeenCalledWith(
      "/v1/render-jobs",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it.each([
    [jsonResponse({}, 202)],
    [jsonResponse({ job: { id: 3 } }, 202)],
    [jsonResponse({ error: true }, 500)],
  ])("rejects an invalid queue response", async (response) => {
    await expect(
      queueVideo(
        createMinimalProject(),
        "composition-1",
        {
          format: "webm",
          resolution: 720,
          fps: 24,
          transparent: true,
          frame: 2,
        },
        () => Promise.resolve(response),
      ),
    ).rejects.toThrow("RENDER_QUEUE_FAILED");
  });

  it("normalizes status progress and optional artifact fields", () => {
    expect(renderSnapshot({ status: "rendering" })).toEqual({
      status: "rendering",
      percent: 40,
    });
    expect(
      renderSnapshot({
        status: "succeeded",
        percent: 99,
        artifactUrl: "blob:video",
        filename: "video.mp4",
        errorCode: "IGNORED_AFTER_SUCCESS",
      }),
    ).toEqual({
      status: "succeeded",
      percent: 99,
      artifactUrl: "blob:video",
      filename: "video.mp4",
      errorCode: "IGNORED_AFTER_SUCCESS",
    });
    expect(() => renderSnapshot(null)).toThrow("RENDER_STATUS_INVALID");
    expect(() => renderSnapshot({ status: "unknown" })).toThrow(
      "RENDER_STATUS_INVALID",
    );
  });

  it("loads status and cancels with fail-closed responses", async () => {
    const controller = new AbortController();
    await expect(
      loadRenderJob("job-1", controller.signal, () =>
        Promise.resolve(jsonResponse({ status: "encoding" })),
      ),
    ).resolves.toEqual({ status: "encoding", percent: 75 });
    await expect(
      loadRenderJob("job-1", controller.signal, () =>
        Promise.resolve(jsonResponse({}, 500)),
      ),
    ).rejects.toThrow("RENDER_STATUS_FAILED");
    await expect(
      cancelVideo("job-1", () => Promise.resolve(new Response("{}"))),
    ).resolves.toBeUndefined();
    await expect(
      cancelVideo("job-1", () =>
        Promise.resolve(new Response("", { status: 503 })),
      ),
    ).rejects.toThrow("RENDER_CANCEL_FAILED");
  });
});
