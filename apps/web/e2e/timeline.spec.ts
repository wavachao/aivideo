import { expect, test } from "@playwright/test";

test("stagger is frame-exact and reversible", async ({ page }) => {
  await page.goto("/projects/new");
  await page
    .getByLabel("脚本内容")
    .fill("显式顺序和整数帧让交错动画每次预览与导出都一致。".repeat(3));
  await page.getByRole("button", { name: "创建项目" }).click();
  await page.getByRole("button", { name: /选择图层 Title/u }).click();
  await page
    .getByRole("button", { name: /选择图层 Eyebrow/u })
    .click({ modifiers: ["Shift"] });
  await page
    .getByRole("button", { name: /选择图层 Subtitle/u })
    .click({ modifiers: ["Shift"] });
  await page.getByLabel("动画预设").selectOption("stagger");
  await page.getByRole("button", { name: "应用动画" }).click();
  await page.getByLabel("播放头").fill("8");

  const title = page.locator('[data-node-id$="-title"]').first();
  const eyebrow = page.locator('[data-node-id$="-eyebrow"]').first();
  const subtitle = page.locator('[data-node-id$="-subtitle"]').first();
  await expect(title).toHaveAttribute("opacity", "0.5");
  await expect(eyebrow).toHaveAttribute("opacity", "0.25");
  await expect(subtitle).toHaveAttribute("opacity", "0");
  await expect(title).toHaveAttribute("transform", /translate\(72 664\.8\)/u);

  const snapshot = page.getByTestId("project-json");
  await expect(snapshot).toContainText('"preset":"stagger"');
  await page.getByRole("button", { name: /选择时间轴图层 Title/u }).click();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({
    path: "../../test-results/web/task11-timeline-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.screenshot({
    path: "../../test-results/web/task11-timeline-narrow.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "撤销" }).click();
  await expect(snapshot).not.toContainText('"preset":"stagger"');
});
