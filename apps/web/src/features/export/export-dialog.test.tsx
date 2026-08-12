import { createMinimalProject } from "@scenesvg/test-fixtures";
import { render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ExportDialog, exportPresetCompatibility } from "./export-dialog.js";

describe("ExportDialog", () => {
  let createObjectUrlCalls: unknown[][];
  let anchorClickCalls: unknown[][];

  beforeEach(() => {
    localStorage.clear();
    createObjectUrlCalls = [];
    anchorClickCalls = [];
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: (...arguments_: unknown[]) => {
        createObjectUrlCalls.push(arguments_);
        return "blob:scenesvg-test";
      },
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: vi.fn(),
    });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
      (...arguments_: unknown[]) => {
        anchorClickCalls.push(arguments_);
      },
    );
  });

  it("exposes exactly the P0 formats and compatible transparency", () => {
    expect(exportPresetCompatibility("mp4", true)).toEqual({
      compatible: false,
      reason: "MP4 不支持透明背景",
    });
    expect(exportPresetCompatibility("webm", true).compatible).toBe(true);
    render(
      <ExportDialog
        project={createMinimalProject()}
        compositionId="composition-1"
        frame={0}
        onClose={vi.fn()}
        onQueueVideo={vi.fn(() => Promise.resolve("job-1"))}
      />,
    );
    expect(
      within(screen.getByLabelText("导出格式"))
        .getAllByRole("option")
        .map(({ textContent }) => textContent),
    ).toEqual(["MP4", "WebM", "GIF", "PNG", "SVG", "Project JSON"]);
  });

  it("shows an estimated-size warning and queues video", async () => {
    const user = userEvent.setup();
    const onQueueVideo = vi.fn(() => Promise.resolve("job-1"));
    render(
      <ExportDialog
        project={createMinimalProject()}
        compositionId="composition-1"
        frame={0}
        onClose={vi.fn()}
        onQueueVideo={onQueueVideo}
      />,
    );
    await user.selectOptions(screen.getByLabelText("导出格式"), "gif");
    expect(screen.getByRole("alert")).toHaveTextContent("15 秒");
    await user.selectOptions(screen.getByLabelText("导出格式"), "mp4");
    await user.click(screen.getByRole("button", { name: "开始导出" }));
    expect(onQueueVideo).toHaveBeenCalledOnce();
    expect(await screen.findByText("正在排队")).toBeVisible();
  });

  it.each([
    ["json", "application/json"],
    ["svg", "image/svg+xml"],
  ] as const)(
    "downloads a validated %s artifact",
    async (format, contentType) => {
      const user = userEvent.setup();
      render(
        <ExportDialog
          project={createMinimalProject()}
          compositionId="composition-1"
          frame={0}
          onClose={vi.fn()}
          onQueueVideo={vi.fn(() => Promise.resolve("job-1"))}
        />,
      );
      await user.selectOptions(screen.getByLabelText("导出格式"), format);
      await user.click(screen.getByRole("button", { name: "开始导出" }));
      const blob = createObjectUrlCalls[0]?.[0];
      expect(blob).toBeInstanceOf(Blob);
      expect((blob as Blob).type).toBe(contentType);
      expect(anchorClickCalls).toHaveLength(1);
    },
  );

  it("renders the selected frame to an exact-size PNG", async () => {
    const user = userEvent.setup();
    const drawImage = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      drawImage,
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
      (callback) => {
        callback(new Blob(["png"], { type: "image/png" }));
      },
    );
    Object.defineProperty(globalThis, "Image", {
      configurable: true,
      value: class {
        src = "";
        decode = () => Promise.resolve();
      },
    });
    render(
      <ExportDialog
        project={createMinimalProject()}
        compositionId="composition-1"
        frame={0}
        onClose={vi.fn()}
        onQueueVideo={vi.fn(() => Promise.resolve("job-1"))}
      />,
    );
    await user.selectOptions(screen.getByLabelText("导出格式"), "png");
    await user.click(screen.getByRole("button", { name: "开始导出" }));
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 1080, 1920);
  });

  it("disables incompatible MP4 transparency and permits transparent WebM", async () => {
    const user = userEvent.setup();
    render(
      <ExportDialog
        project={createMinimalProject()}
        compositionId="composition-1"
        frame={0}
        onClose={vi.fn()}
        onQueueVideo={vi.fn(() => Promise.resolve("job-1"))}
      />,
    );
    await user.click(screen.getByRole("checkbox", { name: "透明背景" }));
    expect(screen.getByRole("button", { name: "开始导出" })).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent("MP4 不支持透明背景");
    await user.selectOptions(screen.getByLabelText("导出格式"), "webm");
    expect(screen.getByRole("button", { name: "开始导出" })).toBeEnabled();
  });

  it("restores a persisted job, exposes its safe download, and closes", async () => {
    const user = userEvent.setup();
    const project = createMinimalProject();
    const onClose = vi.fn();
    localStorage.setItem(`scenesvg:render-job:${project.id}`, "job-restored");
    render(
      <ExportDialog
        project={project}
        compositionId="composition-1"
        frame={0}
        onClose={onClose}
        onQueueVideo={vi.fn(() => Promise.resolve("job-1"))}
        loadJob={vi.fn(() =>
          Promise.resolve({
            status: "succeeded" as const,
            percent: 100,
            artifactUrl: "blob:completed",
            filename: "completed.mp4",
          }),
        )}
      />,
    );
    expect(
      await screen.findByRole("link", { name: "下载文件" }),
    ).toHaveAttribute("download", "completed.mp4");
    expect(
      localStorage.getItem(`scenesvg:render-job:${project.id}`),
    ).toBeNull();
    await user.click(screen.getByRole("button", { name: "关闭导出" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("cancels and resets a queued job for retry", async () => {
    const user = userEvent.setup();
    const cancel = vi.fn(() => Promise.resolve());
    render(
      <ExportDialog
        project={createMinimalProject()}
        compositionId="composition-1"
        frame={0}
        onClose={vi.fn()}
        onQueueVideo={vi.fn(() => Promise.resolve("job-1"))}
        onCancelVideo={cancel}
      />,
    );
    await user.click(screen.getByRole("button", { name: "开始导出" }));
    await user.click(await screen.findByRole("button", { name: "取消导出" }));
    expect(cancel).toHaveBeenCalledWith("job-1");
    expect(screen.getByText("已取消")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "重试" }));
    expect(screen.getByRole("button", { name: "开始导出" })).toBeVisible();
  });
});
