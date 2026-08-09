import { expect, test } from "@playwright/test";

test("keyboard-only project creation opens the editor shell", async ({
  page,
}) => {
  await page.goto("/projects/new");
  await page
    .getByLabel("脚本内容")
    .fill("把复杂内容整理成清晰分镜，并让每一层都可以继续编辑。".repeat(3));
  await page.getByRole("button", { name: "创建项目" }).focus();
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/\/projects\/project-[a-z0-9-]+\/editor$/);
  await expect(page.getByRole("banner")).toContainText(
    "把复杂内容整理成清晰分镜",
  );
  await expect(
    page.getByRole("navigation", { name: "场景列表" }),
  ).toBeVisible();
  await expect(page.getByRole("main", { name: "画布" })).toBeVisible();
  await expect(
    page.getByRole("complementary", { name: "属性检查器" }),
  ).toBeVisible();
  await expect(page.getByRole("region", { name: "时间轴" })).toBeVisible();
  await page.screenshot({
    path: "../../test-results/web/task7-new-project-desktop.png",
    fullPage: true,
  });
});
