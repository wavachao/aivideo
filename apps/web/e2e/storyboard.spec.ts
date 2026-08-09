import { expect, test } from "@playwright/test";

test("review, generate, retry, and enter the editor offline", async ({
  page,
}) => {
  await page.goto("/projects/new");
  await page
    .getByLabel("脚本内容")
    .fill(
      "先确认叙事结构，再生成可编辑画面。每个场景独立完成，失败时只重试当前场景。".repeat(
        3,
      ),
    );
  await page.getByRole("button", { name: "生成分镜" }).click();

  const projectId = new URL(page.url()).pathname.split("/")[2];
  if (projectId === undefined)
    throw new Error("Project route is missing an ID.");
  const failureId = `${projectId}-story-4`;
  await page.goto(`/projects/${projectId}/storyboard?failOnce=${failureId}`);
  const cards = page.getByRole("article");
  await expect(cards).toHaveCount(6);
  await cards.nth(1).getByRole("button", { name: /上移/u }).click();

  await page.getByRole("button", { name: "确认并生成场景" }).click();
  await expect(page.locator(".status-ready")).toHaveCount(5);
  const failed = page.getByTestId(`story-card-${failureId}`);
  await expect(failed).toContainText("生成失败");
  await failed.getByRole("button", { name: "重试", exact: true }).click();
  await expect(page.locator(".status-ready")).toHaveCount(6);

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({
    path: "../../test-results/web/m03-storyboard-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "../../test-results/web/m03-storyboard-narrow.png",
    fullPage: true,
  });

  await page.getByRole("button", { name: "进入编辑器" }).click();
  await expect(page).toHaveURL(/\/editor$/u);
  await expect(
    page.getByRole("navigation", { name: "场景列表" }),
  ).toBeVisible();
});
