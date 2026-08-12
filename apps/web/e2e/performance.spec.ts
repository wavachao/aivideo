import { mkdir, readFile, writeFile } from "node:fs/promises";
import { arch, cpus, platform, totalmem } from "node:os";
import { resolve } from "node:path";

import { expect, test } from "@playwright/test";

const percentile = (samples: readonly number[], ratio: number) => {
  const sorted = [...samples].sort((left, right) => left - right);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * ratio))];
};

test("measures first interaction, 20-scene scrubbing, and autosave", async ({
  page,
}) => {
  const fixturePath = resolve(
    process.cwd(),
    "../../tests/e2e/fixtures/09-twenty-scenes.json",
  );
  const project = JSON.parse(await readFile(fixturePath, "utf8")) as {
    id: string;
    scenes: Array<{
      nodes: Array<{ id: string; props: Record<string, unknown> }>;
    }>;
  };
  const sourceNode = project.scenes[0]?.nodes[0];
  if (sourceNode === undefined) throw new Error("PERFORMANCE_FIXTURE_INVALID");
  project.scenes[0].nodes = Array.from({ length: 150 }, (_, index) => ({
    ...sourceNode,
    id: `browser-performance-node-${String(index)}`,
    props: {
      ...sourceNode.props,
      x: (index % 15) * 72,
      y: Math.floor(index / 15) * 96,
    },
  }));
  await page.addInitScript((value) => {
    localStorage.setItem(`scenesvg:project:${value.id}`, JSON.stringify(value));
  }, project);

  const interactiveSamples: number[] = [];
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const started = performance.now();
    await page.goto(`/projects/${project.id}/editor`);
    await expect(page.getByRole("main", { name: "画布" })).toBeVisible();
    interactiveSamples.push(performance.now() - started);
  }

  const sceneSwitchSamples: number[] = [];
  const sceneCards = page.locator(".scene-card");
  await expect(sceneCards).toHaveCount(20);
  for (let index = 0; index < 20; index += 1) {
    const started = performance.now();
    await sceneCards.nth(index).click();
    sceneSwitchSamples.push(performance.now() - started);
  }

  const scrubSamples = await page.getByLabel("播放头").evaluate((element) => {
    const input = element as HTMLInputElement;
    const values = Array.from({ length: 100 }, (_, index) =>
      Math.floor((index / 99) * Number(input.max)),
    );
    return values.map((value) => {
      const started = performance.now();
      input.value = String(value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      return performance.now() - started;
    });
  });

  const autosaveStarted = performance.now();
  await page.getByRole("button", { name: "上移场景 20" }).click();
  await expect(page.getByText(/已自动保存/u)).toBeVisible({ timeout: 2_000 });
  const autosaveMs = performance.now() - autosaveStarted;

  const firstInteractionMedianMs = percentile(interactiveSamples, 0.5);
  const sceneSwitchP95Ms = percentile(sceneSwitchSamples, 0.95);
  const scrubP95Ms = percentile(scrubSamples, 0.95);
  expect(firstInteractionMedianMs).toBeLessThan(3_000);
  expect(sceneSwitchP95Ms).toBeLessThan(300);
  expect(scrubP95Ms).toBeLessThan(100);
  expect(autosaveMs).toBeLessThan(2_000);

  const outputDirectory = resolve(process.cwd(), "../../test-results/release");
  await mkdir(outputDirectory, { recursive: true });
  await writeFile(
    resolve(outputDirectory, "editor-ui-performance.json"),
    `${JSON.stringify(
      {
        status: "passed",
        scenes: 20,
        nodesInStressScene: 150,
        firstInteractionMedianMs,
        firstInteractionBudgetMs: 3_000,
        sceneSwitchP95Ms,
        sceneSwitchBudgetMs: 300,
        scrubP95Ms,
        operationBudgetMs: 100,
        autosaveMs,
        autosaveBudgetMs: 2_000,
        hardware: {
          platform: platform(),
          arch: arch(),
          cpuModel: cpus()[0]?.model ?? "unknown",
          cpuCount: cpus().length,
          memoryBytes: totalmem(),
          browser: await page.evaluate(() => navigator.userAgent),
        },
      },
      null,
      2,
    )}\n`,
  );
});
