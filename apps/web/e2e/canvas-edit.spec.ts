import { expect, test } from "@playwright/test";

test("drag is one reversible command and survives refresh", async ({
  page,
}) => {
  await page.goto("/projects/new");
  await page
    .getByLabel("脚本内容")
    .fill("把结构化内容变成可以精确调整的动态图形场景。".repeat(3));
  await page.getByRole("button", { name: "创建项目" }).click();

  const snapshot = page.getByTestId("project-json");
  const before = await snapshot.textContent();
  const background = page.locator('[data-node-id$="-background"]');
  await background.dragTo(page.getByRole("main", { name: "画布" }), {
    sourcePosition: { x: 10, y: 10 },
    targetPosition: { x: 360, y: 150 },
  });
  const after = await snapshot.textContent();
  expect(after).not.toBe(before);
  await page.getByRole("button", { name: "撤销" }).click();
  await expect(snapshot).toHaveText(before ?? "");
  await page.getByRole("button", { name: "重做" }).click();
  await expect(snapshot).toHaveText(after ?? "");
  await expect(page.getByText(/已自动保存/u)).toBeVisible();
  await page.reload();
  const reloaded = JSON.parse(after ?? "{}") as Record<string, unknown>;
  reloaded.revision = 1;
  await expect(page.getByTestId("project-json")).toHaveText(
    JSON.stringify(reloaded),
  );

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({
    path: "../../test-results/web/task9-canvas-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.screenshot({
    path: "../../test-results/web/task9-canvas-narrow.png",
    fullPage: true,
  });
});

test("keyboard inspector workflow is reversible", async ({ page }) => {
  await page.goto("/projects/new");
  await page
    .getByLabel("脚本内容")
    .fill("检查器编辑必须保持结构化、可撤销并可稳定重做。".repeat(3));
  await page.getByRole("button", { name: "创建项目" }).click();
  const snapshot = page.getByTestId("project-json");
  const before = await snapshot.textContent();
  await page.getByRole("button", { name: /选择图层 Title/u }).click();
  await page.getByLabel("文本内容").fill("可撤销的新标题");
  await page.getByLabel("文本内容").press("Enter");
  await page.getByRole("button", { name: "复制图层" }).click();
  await page.getByRole("button", { name: "上移图层" }).click();
  await page.getByRole("button", { name: "上移图层" }).click();
  const after = await snapshot.textContent();
  await expect(page.getByRole("main", { name: "画布" })).toContainText(
    "可撤销的新标题",
  );
  for (let count = 0; count < 4; count += 1)
    await page.getByRole("button", { name: "撤销" }).click();
  await expect(snapshot).toHaveText(before ?? "");
  for (let count = 0; count < 4; count += 1)
    await page.getByRole("button", { name: "重做" }).click();
  await expect(snapshot).toHaveText(after ?? "");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({
    path: "../../test-results/web/task10-inspector-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.screenshot({
    path: "../../test-results/web/task10-inspector-narrow.png",
    fullPage: true,
  });
});
