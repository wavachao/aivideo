import { readFile } from "node:fs/promises";

import { ProjectSchema } from "@scenesvg/schema";
import { expect, test, type Page } from "@playwright/test";

const createProject = async (page: Page) => {
  await page.goto("/projects/new");
  await page
    .getByLabel("脚本内容")
    .fill("把结构化场景稳定导出为视频、图片、SVG 和可恢复项目。".repeat(3));
  await page.getByRole("button", { name: "创建项目" }).click();
  await page.getByRole("button", { name: "导出", exact: true }).click();
};

const selectAndDownload = async (page: Page, format: string) => {
  await page.getByLabel("导出格式").selectOption(format);
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "开始导出" }).click();
  return pending;
};

test("exports validated JSON, static SVG, and exact-size PNG", async ({
  page,
}) => {
  await createProject(page);

  const jsonDownload = await selectAndDownload(page, "json");
  const jsonPath = await jsonDownload.path();
  expect(jsonDownload.suggestedFilename()).toMatch(/\.json$/u);
  expect(
    ProjectSchema.safeParse(
      JSON.parse(await readFile(jsonPath ?? "", "utf8")) as unknown,
    ).success,
  ).toBe(true);

  const svgDownload = await selectAndDownload(page, "svg");
  const svgPath = await svgDownload.path();
  const svg = await readFile(svgPath ?? "", "utf8");
  expect(svgDownload.suggestedFilename()).toMatch(/\.svg$/u);
  expect(svg).toContain("<svg");
  expect(svg).not.toMatch(/<script|foreignObject|href=["']https?:/iu);

  const pngDownload = await selectAndDownload(page, "png");
  const pngPath = await pngDownload.path();
  const png = await readFile(pngPath ?? "");
  expect(pngDownload.suggestedFilename()).toMatch(/\.png$/u);
  expect(png.subarray(1, 4).toString("ascii")).toBe("PNG");
  expect(png.readUInt32BE(16)).toBe(1080);
  expect(png.readUInt32BE(20)).toBe(1920);

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({
    path: "../../test-results/web/m04-export-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 430, height: 900 });
  await page.screenshot({
    path: "../../test-results/web/m04-export-narrow.png",
    fullPage: true,
  });
});

test("queues, cancels, retries, and downloads a completed MP4", async ({
  page,
}) => {
  let sequence: "cancel" | "success" = "cancel";
  await page.route("**/v1/render-jobs", async (route) => {
    await route.fulfill({
      status: 202,
      contentType: "application/json",
      body: JSON.stringify({ job: { id: `job-${sequence}` } }),
    });
  });
  await page.route("**/v1/render-jobs/job-*", async (route) => {
    const succeeded = sequence === "success";
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(
        succeeded
          ? {
              status: "succeeded",
              percent: 100,
              artifactUrl: "data:video/mp4;base64,AAAAIGZ0eXBpc29t",
              filename: "short-export.mp4",
            }
          : { status: "queued", percent: 0 },
      ),
    });
  });
  await page.route("**/v1/render-jobs/job-*:cancel", async (route) => {
    sequence = "success";
    await route.fulfill({ status: 200, body: "{}" });
  });

  await createProject(page);
  await page.getByRole("button", { name: "开始导出" }).click();
  await expect(page.getByText("正在排队")).toBeVisible();
  await page.getByRole("button", { name: "取消导出" }).click();
  await expect(page.getByText("已取消")).toBeVisible();
  await page.getByRole("button", { name: "重试" }).click();
  await page.getByRole("button", { name: "开始导出" }).click();
  await expect(page.getByText("导出完成")).toBeVisible();
  const pending = page.waitForEvent("download");
  await page.getByRole("link", { name: "下载文件" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("short-export.mp4");
});
