import { expect, test, type Page } from "@playwright/test";

const projectSnapshot = async (page: Page) => {
  const text = await page.getByTestId("project-json").textContent();
  if (text === null) throw new Error("Project snapshot is missing.");
  return text;
};

test("applies a scoped AI patch, autosaves, and surfaces stale revisions", async ({
  page,
  context,
}) => {
  await page.goto("/projects/new");
  await page
    .getByLabel("脚本内容")
    .fill("AI 修改必须只影响当前选择，并在版本冲突时保护用户编辑。".repeat(3));
  await page.getByRole("button", { name: "创建项目" }).click();
  const editorUrl = page.url();
  const stalePage = await context.newPage();
  await stalePage.goto(editorUrl);

  const before = await projectSnapshot(page);
  await page.getByRole("button", { name: "选择图层 Accent" }).click();
  await page
    .getByRole("button", { name: "选择图层 Title" })
    .click({ modifiers: ["Shift"] });
  await page
    .getByRole("button", { name: "选择图层 Eyebrow" })
    .click({ modifiers: ["Shift"] });
  await page.getByLabel("AI 局部指令").fill("让三张卡片依次错开进入");
  await page.getByRole("button", { name: "预览 AI 修改" }).click();
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(3);
  await page.getByRole("button", { name: "接受全部修改" }).click();

  const applied = await projectSnapshot(page);
  expect(applied).toContain("ai-stagger-");
  const parsed = JSON.parse(applied) as {
    scenes: Array<{
      nodes: Array<{ id: string; animations: Array<{ id?: string }> }>;
    }>;
  };
  const subtitle = parsed.scenes[0]?.nodes.find(({ id }) =>
    id.endsWith("-subtitle"),
  );
  expect(
    subtitle?.animations.some(({ id }) => id?.startsWith("ai-stagger-")),
  ).toBe(false);

  await page.getByRole("button", { name: "撤销" }).click();
  await expect(page.getByTestId("project-json")).toHaveText(before);
  await page.getByRole("button", { name: "重做" }).click();
  await expect(page.getByTestId("project-json")).toHaveText(applied);
  await expect(page.getByText(/已自动保存/u)).toBeVisible();

  await stalePage.getByRole("button", { name: "选择图层 Subtitle" }).click();
  await stalePage.getByRole("main", { name: "画布" }).press("ArrowRight");
  await expect(
    stalePage.getByRole("dialog", { name: "保存冲突" }),
  ).toBeVisible();
  await stalePage.getByRole("button", { name: "另存为副本" }).click();
  await expect(
    stalePage.getByRole("dialog", { name: "保存冲突" }),
  ).toBeHidden();

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({
    path: "../../test-results/web/m03-ai-patch-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.screenshot({
    path: "../../test-results/web/m03-ai-patch-narrow.png",
    fullPage: true,
  });
});
