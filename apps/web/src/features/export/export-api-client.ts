import type { Project } from "@scenesvg/schema";

import type { VideoPreset } from "./export-dialog.js";
import type { RenderSnapshot } from "./render-progress.js";

type FetchLike = (
  input: RequestInfo | URL,
  init?: RequestInit,
) => Promise<Response>;

const workspaceHeaders = {
  "content-type": "application/json",
  "x-workspace-id": "local-workspace",
};

const isRenderJobResponse = (
  value: unknown,
): value is { readonly job: { readonly id: string } } =>
  typeof value === "object" &&
  value !== null &&
  "job" in value &&
  typeof value.job === "object" &&
  value.job !== null &&
  "id" in value.job &&
  typeof value.job.id === "string";

export const queueVideo = async (
  project: Project,
  compositionId: string,
  preset: VideoPreset,
  request: FetchLike = fetch,
): Promise<string> => {
  const response = await request("/v1/render-jobs", {
    method: "POST",
    headers: workspaceHeaders,
    body: JSON.stringify({
      projectId: project.id,
      revision: project.revision,
      compositionId,
      preset,
    }),
  });
  const body = (await response.json()) as unknown;
  if (!response.ok || !isRenderJobResponse(body))
    throw new Error("RENDER_QUEUE_FAILED");
  return body.job.id;
};

const statusPercent: Readonly<Record<RenderSnapshot["status"], number>> = {
  queued: 0,
  rendering: 40,
  encoding: 75,
  uploading: 90,
  succeeded: 100,
  failed: 100,
  cancelled: 100,
};

export const renderSnapshot = (value: unknown): RenderSnapshot => {
  if (typeof value !== "object" || value === null || !("status" in value))
    throw new Error("RENDER_STATUS_INVALID");
  const status = value.status;
  if (typeof status !== "string" || !(status in statusPercent))
    throw new Error("RENDER_STATUS_INVALID");
  const typedStatus = status as RenderSnapshot["status"];
  return {
    status: typedStatus,
    percent:
      "percent" in value && typeof value.percent === "number"
        ? value.percent
        : statusPercent[typedStatus],
    ...("errorCode" in value && typeof value.errorCode === "string"
      ? { errorCode: value.errorCode }
      : {}),
    ...("artifactUrl" in value && typeof value.artifactUrl === "string"
      ? { artifactUrl: value.artifactUrl }
      : {}),
    ...("filename" in value && typeof value.filename === "string"
      ? { filename: value.filename }
      : {}),
  };
};

export const loadRenderJob = async (
  jobId: string,
  signal: AbortSignal,
  request: FetchLike = fetch,
): Promise<RenderSnapshot> => {
  const response = await request(
    `/v1/render-jobs/${encodeURIComponent(jobId)}`,
    {
      headers: { "x-workspace-id": "local-workspace" },
      signal,
    },
  );
  const body = (await response.json()) as unknown;
  if (!response.ok) throw new Error("RENDER_STATUS_FAILED");
  return renderSnapshot(body);
};

export const cancelVideo = async (
  jobId: string,
  request: FetchLike = fetch,
): Promise<void> => {
  const response = await request(
    `/v1/render-jobs/${encodeURIComponent(jobId)}:cancel`,
    {
      method: "POST",
      headers: workspaceHeaders,
      body: "{}",
    },
  );
  if (!response.ok) throw new Error("RENDER_CANCEL_FAILED");
};
