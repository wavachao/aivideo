import { createMinimalProject } from "@scenesvg/test-fixtures";
import { describe, expect, it, vi } from "vitest";

import { loadRenderFrame } from "./render-frame-loader.js";

describe("loadRenderFrame", () => {
  it("loads and validates an exact revision with its internal token", async () => {
    const project = createMinimalProject();
    const fetcher = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ project, assetUrls: {} }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    const result = await loadRenderFrame(
      {
        revisionId: `${project.id}:revision:0`,
        compositionId: project.compositions[0]?.id ?? "missing",
        frame: 0,
        token: "short-lived-token",
      },
      fetcher,
    );

    expect(result.project).toEqual(project);
    expect(fetcher).toHaveBeenCalledWith(
      expect.stringContaining("token=short-lived-token"),
      expect.objectContaining({ credentials: "omit" }),
    );
  });

  it.each([
    [401, "RENDER_TOKEN_INVALID"],
    [404, "RENDER_REVISION_MISSING"],
  ])("maps HTTP %s to %s", async (status, code) => {
    await expect(
      loadRenderFrame(
        {
          revisionId: "revision",
          compositionId: "composition",
          frame: 0,
          token: "token",
        },
        () => Promise.resolve(new Response(null, { status })),
      ),
    ).rejects.toMatchObject({ code });
  });

  it("rejects invalid frames and schema-invalid projects", async () => {
    const project = createMinimalProject();
    const response = (body: unknown) =>
      Promise.resolve(
        new Response(JSON.stringify(body), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
    await expect(
      loadRenderFrame(
        {
          revisionId: "revision",
          compositionId: project.compositions[0]?.id ?? "missing",
          frame: -1,
          token: "token",
        },
        () => response({ project, assetUrls: {} }),
      ),
    ).rejects.toMatchObject({ code: "RENDER_FRAME_INVALID" });
    await expect(
      loadRenderFrame(
        {
          revisionId: "revision",
          compositionId: "composition",
          frame: 0,
          token: "token",
        },
        () => response({ project: { id: "bad" }, assetUrls: {} }),
      ),
    ).rejects.toMatchObject({ code: "RENDER_PROJECT_INVALID" });
    await expect(
      loadRenderFrame(
        {
          revisionId: "revision",
          compositionId: project.compositions[0]?.id ?? "missing",
          frame: 10_000,
          token: "token",
        },
        () => response({ project, assetUrls: {} }),
      ),
    ).rejects.toMatchObject({ code: "RENDER_FRAME_INVALID" });
    await expect(
      loadRenderFrame(
        {
          revisionId: "revision",
          compositionId: "composition",
          frame: 0,
          token: "token",
        },
        () => response({ project, assetUrls: { unsafe: 42 } }),
      ),
    ).rejects.toMatchObject({ code: "RENDER_PROJECT_INVALID" });
    await expect(
      loadRenderFrame(
        {
          revisionId: "revision",
          compositionId: "composition",
          frame: 0,
          token: "token",
        },
        () => Promise.resolve(new Response(null, { status: 500 })),
      ),
    ).rejects.toMatchObject({ code: "RENDER_REVISION_MISSING" });
  });
});
