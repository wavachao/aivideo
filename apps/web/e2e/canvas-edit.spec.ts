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
  await page.reload();
  await expect(page.getByTestId("project-json")).toHaveText(after ?? "");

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
