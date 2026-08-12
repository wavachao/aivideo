import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Project } from "@scenesvg/schema";
import { SvgComposition } from "@scenesvg/svg-renderer";
import { evaluateFrame } from "@scenesvg/timeline";
import { useParams, useSearchParams } from "react-router-dom";

import { waitForAssets } from "../features/render/asset-barrier.js";
import { waitForFonts } from "../features/render/font-barrier.js";
import {
  loadRenderFrame,
  type LoadedRenderFrame,
  type RenderFrameLoader,
  type RenderFrameRequest,
} from "../features/render/render-frame-loader.js";

declare global {
  interface Window {
    __SCENESVG_FRAME_READY__?: boolean;
  }
}

interface RenderFrameRouteProps {
  readonly load?: RenderFrameLoader;
  readonly prepare?: (loaded: LoadedRenderFrame) => Promise<void>;
  readonly afterLayout?: () => Promise<void>;
}

const assetRequest = async (url: string): Promise<boolean> => {
  try {
    const response = await fetch(url, {
      method: "HEAD",
      credentials: "omit",
      redirect: "error",
    });
    return response.ok;
  } catch {
    return false;
  }
};

const prepareLoadedFrame = async (loaded: LoadedRenderFrame): Promise<void> => {
  await waitForFonts(Object.values(loaded.project.brand.fonts), document.fonts);
  await waitForAssets(
    loaded.project.assets.map(({ id }) => id),
    (id) => {
      const url = loaded.assetUrls[id];
      return url === undefined ? false : assetRequest(url);
    },
  );
};

const afterFinalLayout = (): Promise<void> =>
  new Promise((resolve, reject) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (document.querySelector("[data-render-mode='export']") === null) {
          reject(new Error("RENDER_SVG_MISSING"));
        } else resolve();
      });
    });
  });

const routeRequest = (
  revisionId: string | undefined,
  compositionId: string | undefined,
  query: URLSearchParams,
): RenderFrameRequest | undefined => {
  const frame = Number(query.get("frame"));
  const token = query.get("token");
  return revisionId === undefined ||
    compositionId === undefined ||
    token === null
    ? undefined
    : { revisionId, compositionId, frame, token };
};

const RenderedFrame = ({
  project,
  compositionId,
  frame,
  assetUrls,
}: {
  readonly project: Project;
  readonly compositionId: string;
  readonly frame: number;
  readonly assetUrls: Readonly<Record<string, string>>;
}) => {
  const container = useRef<HTMLDivElement>(null);
  const value = evaluateFrame({ project, compositionId, frame });
  useLayoutEffect(() => {
    for (const element of container.current?.querySelectorAll("[href]") ?? []) {
      const href = element.getAttribute("href");
      if (href?.startsWith("asset://") !== true) continue;
      const resolved = assetUrls[href.slice("asset://".length)];
      if (resolved !== undefined) element.setAttribute("href", resolved);
    }
  }, [assetUrls]);
  return (
    <main
      aria-label="渲染帧"
      style={{ width: value.width, height: value.height, overflow: "hidden" }}
    >
      <div ref={container} role="img" aria-label={`渲染帧 ${String(frame)}`}>
        <SvgComposition value={value} mode="export" />
      </div>
    </main>
  );
};

const usePreparedFrame = (
  request: RenderFrameRequest | undefined,
  load: RenderFrameLoader,
  prepare: (loaded: LoadedRenderFrame) => Promise<void>,
) => {
  const [loaded, setLoaded] = useState<LoadedRenderFrame | undefined>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    window.__SCENESVG_FRAME_READY__ = false;
    if (request === undefined) {
      setFailed(true);
      return;
    }
    let active = true;
    void load(request)
      .then(async (result) => {
        await prepare(result);
        if (active) setLoaded(result);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [
    load,
    prepare,
    request?.compositionId,
    request?.frame,
    request?.revisionId,
    request?.token,
  ]);
  return { loaded, failed, setFailed };
};

const useReadyFrame = (
  loaded: LoadedRenderFrame | undefined,
  afterLayout: () => Promise<void>,
  onFailure: (failed: boolean) => void,
) => {
  useEffect(() => {
    if (loaded === undefined) return;
    let active = true;
    void afterLayout()
      .then(() => {
        if (active) window.__SCENESVG_FRAME_READY__ = true;
      })
      .catch(() => {
        if (active) onFailure(true);
      });
    return () => {
      active = false;
    };
  }, [afterLayout, loaded, onFailure]);
};

export const RenderFrameRoute = ({
  load = loadRenderFrame,
  prepare = prepareLoadedFrame,
  afterLayout = afterFinalLayout,
}: RenderFrameRouteProps) => {
  const { revisionId, compositionId } = useParams();
  const [query] = useSearchParams();
  const request = routeRequest(revisionId, compositionId, query);
  const { loaded, failed, setFailed } = usePreparedFrame(
    request,
    load,
    prepare,
  );
  useReadyFrame(loaded, afterLayout, setFailed);

  if (failed || request === undefined)
    return <p role="alert">RENDER_FRAME_FAILED</p>;
  if (loaded === undefined) return null;
  return (
    <RenderedFrame
      project={loaded.project}
      compositionId={request.compositionId}
      frame={request.frame}
      assetUrls={loaded.assetUrls}
    />
  );
};
