import { ProjectSchema, type Project } from "@scenesvg/schema";

export type RenderFrameLoadErrorCode =
  | "RENDER_TOKEN_INVALID"
  | "RENDER_REVISION_MISSING"
  | "RENDER_PROJECT_INVALID"
  | "RENDER_FRAME_INVALID";

export class RenderFrameLoadError extends Error {
  constructor(readonly code: RenderFrameLoadErrorCode) {
    super(code);
    this.name = "RenderFrameLoadError";
  }
}

export interface RenderFrameRequest {
  readonly revisionId: string;
  readonly compositionId: string;
  readonly frame: number;
  readonly token: string;
}

export interface LoadedRenderFrame {
  readonly project: Project;
  readonly assetUrls: Readonly<Record<string, string>>;
}

export type RenderFrameLoader = (
  request: RenderFrameRequest,
) => Promise<LoadedRenderFrame>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const parseAssetUrls = (
  value: unknown,
): Readonly<Record<string, string>> | undefined => {
  if (!isRecord(value)) return undefined;
  const entries = Object.entries(value);
  if (entries.some(([, url]) => typeof url !== "string")) return undefined;
  return Object.fromEntries(entries) as Readonly<Record<string, string>>;
};

const frameCount = (project: Project, compositionId: string): number => {
  const composition = project.compositions.find(
    ({ id }) => id === compositionId,
  );
  if (composition === undefined) return 0;
  return composition.sceneIds.reduce(
    (total, sceneId) =>
      total +
      (project.scenes.find(({ id }) => id === sceneId)?.durationFrames ?? 0),
    0,
  );
};

export const loadRenderFrame = async (
  request: RenderFrameRequest,
  fetcher: typeof fetch = fetch,
): Promise<LoadedRenderFrame> => {
  if (!Number.isInteger(request.frame) || request.frame < 0)
    throw new RenderFrameLoadError("RENDER_FRAME_INVALID");
  const query = new URLSearchParams({ token: request.token });
  const response = await fetcher(
    `/v1/internal/render-revisions/${encodeURIComponent(request.revisionId)}?${query.toString()}`,
    { credentials: "omit", redirect: "error" },
  );
  if (response.status === 401)
    throw new RenderFrameLoadError("RENDER_TOKEN_INVALID");
  if (response.status === 404)
    throw new RenderFrameLoadError("RENDER_REVISION_MISSING");
  if (!response.ok) throw new RenderFrameLoadError("RENDER_REVISION_MISSING");
  const envelope = (await response.json()) as unknown;
  if (!isRecord(envelope))
    throw new RenderFrameLoadError("RENDER_PROJECT_INVALID");
  const assetUrls = parseAssetUrls(envelope["assetUrls"]);
  const parsed = ProjectSchema.safeParse(envelope["project"]);
  if (assetUrls === undefined)
    throw new RenderFrameLoadError("RENDER_PROJECT_INVALID");
  if (!parsed.success) throw new RenderFrameLoadError("RENDER_PROJECT_INVALID");
  if (request.frame >= frameCount(parsed.data, request.compositionId))
    throw new RenderFrameLoadError("RENDER_FRAME_INVALID");
  return { project: parsed.data, assetUrls };
};
