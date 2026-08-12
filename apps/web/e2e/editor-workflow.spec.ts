import { expect, test } from "@playwright/test";

test("complete local editor workflow stays structured and exportable", async ({
  page,
}) => {
  await page.goto("/projects/new");
  await page
    .getByLabel("脚本内容")
    .fill(
      "从模板、内容、动画、画幅到字幕，整个本地工作流都保持结构化和可撤销。".repeat(
        3,
      ),
    );
  await page.getByRole("button", { name: "创建项目" }).click();

  await page.getByLabel("场景模板").selectOption("comparison");
  await page.getByRole("button", { name: "应用模板" }).click();
  await page.getByRole("button", { name: /选择图层 Title/u }).click();
  await page.getByLabel("文本内容").fill("完整的本地视频工作流");
  await page.getByLabel("文本内容").press("Enter");
  await page.getByLabel("动画预设").selectOption("fade");
  await page.getByRole("button", { name: "应用动画" }).click();

  await page.getByRole("button", { name: "切换到 16:9" }).click();
  await expect(page.locator("svg").first()).toHaveAttribute("width", "1920");
  await page.getByRole("button", { name: "切换到 1:1" }).click();
  await expect(page.locator("svg").first()).toHaveAttribute("height", "1080");
  await page.getByRole("button", { name: "切换到 9:16" }).click();
  await expect(page.getByRole("main", { name: "画布" })).toContainText(
    "完整的本地视频工作流",
  );

  await page.getByLabel("选择音频").setInputFiles({
    name: "voice.mp3",
    mimeType: "audio/mpeg",
    buffer: Buffer.from("synthetic"),
  });
  await page.getByLabel("字幕文本").fill("结构化字幕");
  await page.getByLabel("字幕结束帧").fill("45");
  await page.getByRole("button", { name: "添加字幕" }).click();
  const snapshot = page.getByTestId("project-json");
  await expect(snapshot).toContainText("voice.mp3");
  await expect(snapshot).toContainText("结构化字幕");
  await page.getByRole("button", { name: "撤销" }).click();
  await expect(snapshot).not.toContainText("结构化字幕");
  await page.getByRole("button", { name: "重做" }).click();
  await expect(snapshot).toContainText("结构化字幕");
  await page.getByLabel("播放头").fill("30");

  await page.getByRole("button", { name: "导出", exact: true }).click();
  await page.getByLabel("导出格式").selectOption("json");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "开始导出" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.json$/u);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({
    path: "../../test-results/web/m02-editor-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.screenshot({
    path: "../../test-results/web/m02-editor-tablet.png",
    fullPage: true,
  });
});
