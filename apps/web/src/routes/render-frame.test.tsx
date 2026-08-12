import { render, screen, waitFor } from "@testing-library/react";
import { createMinimalProject } from "@scenesvg/test-fixtures";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { RenderFrameRoute } from "./render-frame.js";

const path = "/__render/revision/composition?frame=0&token=token";

describe("RenderFrameRoute", () => {
  it("sets ready only after the final export SVG layout", async () => {
    const project = createMinimalProject();
    const compositionId = project.compositions[0]?.id ?? "missing";
    window.__SCENESVG_FRAME_READY__ = false;
    render(
      <MemoryRouter
        initialEntries={[
          `/__render/revision/${compositionId}?frame=0&token=token`,
        ]}
      >
        <Routes>
          <Route
            path="/__render/:revisionId/:compositionId"
            element={
              <RenderFrameRoute
                load={() => Promise.resolve({ project, assetUrls: {} })}
                prepare={() => Promise.resolve()}
                afterLayout={() => Promise.resolve()}
              />
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(window.__SCENESVG_FRAME_READY__).toBe(false);
    expect(await screen.findByRole("img")).toBeInTheDocument();
    await waitFor(() => {
      expect(window.__SCENESVG_FRAME_READY__).toBe(true);
    });
  });

  it("never sets ready when loading fails", async () => {
    window.__SCENESVG_FRAME_READY__ = false;
    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route
            path="/__render/:revisionId/:compositionId"
            element={
              <RenderFrameRoute
                load={() => Promise.reject(new Error("bad token"))}
                prepare={vi.fn()}
                afterLayout={() => Promise.resolve()}
              />
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "RENDER_FRAME_FAILED",
    );
    expect(window.__SCENESVG_FRAME_READY__).toBe(false);
  });

  it.each(["prepare", "layout"] as const)(
    "never sets ready when %s fails",
    async (stage) => {
      const project = createMinimalProject();
      const compositionId = project.compositions[0]?.id ?? "missing";
      window.__SCENESVG_FRAME_READY__ = false;
      render(
        <MemoryRouter
          initialEntries={[
            `/__render/revision/${compositionId}?frame=0&token=token`,
          ]}
        >
          <Routes>
            <Route
              path="/__render/:revisionId/:compositionId"
              element={
                <RenderFrameRoute
                  load={() => Promise.resolve({ project, assetUrls: {} })}
                  prepare={() =>
                    stage === "prepare"
                      ? Promise.reject(new Error("missing font"))
                      : Promise.resolve()
                  }
                  afterLayout={() =>
                    stage === "layout"
                      ? Promise.reject(new Error("missing SVG"))
                      : Promise.resolve()
                  }
                />
              }
            />
          </Routes>
        </MemoryRouter>,
      );

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "RENDER_FRAME_FAILED",
      );
      expect(window.__SCENESVG_FRAME_READY__).toBe(false);
    },
  );

  it("rejects a route without the required token", async () => {
    window.__SCENESVG_FRAME_READY__ = false;
    render(
      <MemoryRouter initialEntries={["/__render/revision/composition?frame=0"]}>
        <Routes>
          <Route
            path="/__render/:revisionId/:compositionId"
            element={<RenderFrameRoute />}
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "RENDER_FRAME_FAILED",
    );
    expect(window.__SCENESVG_FRAME_READY__).toBe(false);
  });
});
