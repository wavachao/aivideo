import { createHash } from "node:crypto";
import { mkdir, readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";

import playwright from "../../apps/render-worker/node_modules/playwright/index.js";
import { ProjectSchema } from "../../packages/schema/dist/index.js";
import { renderStaticSvg } from "../../packages/svg-renderer/dist/index.js";
import { safeRect } from "../../packages/templates/dist/index.js";
import { evaluateFrame } from "../../packages/timeline/dist/index.js";
import { describe, expect, it } from "vitest";

import approvedPixelHashes from "./approved-pixel-hashes.json";
import { writeReleaseReport } from "../release-report.js";

const fixtureProjects = async () => {
  const directory = resolve("tests/e2e/fixtures");
  const names = (await readdir(directory))
    .filter((name) => name.endsWith(".json"))
    .sort();
  const projects = await Promise.all(
    names.map(async (name) => ({
      name,
      project: ProjectSchema.parse(
        JSON.parse(await readFile(resolve(directory, name), "utf8")) as unknown,
      ),
    })),
  );
  return { names, projects };
};

const checkpointFrames = (totalFrames: number) =>
  [0, 0.25, 0.5, 0.75, 1].map((ratio) =>
    Math.min(totalFrames - 1, Math.floor((totalFrames - 1) * ratio)),
  );

const frameKey = (name: string, frame: number) => `${name}:${String(frame)}`;

describe("release visual fixtures", () => {
  it("renders five deterministic checkpoints for all ten schema-valid fixtures", async () => {
    const { names, projects } = await fixtureProjects();
    expect(names).toHaveLength(10);
    const hashes: Record<string, string> = {};
    const templates = new Set<string>();
    const ratios = new Set<string>();
    for (const { name, project } of projects) {
      const composition = project.compositions[0];
      expect(composition).toBeDefined();
      if (composition === undefined) continue;
      ratios.add(`${String(composition.width)}x${String(composition.height)}`);
      project.scenes.forEach(({ templateId }) => templates.add(templateId));
      const totalFrames = composition.sceneIds.reduce(
        (sum, id) =>
          sum +
          (project.scenes.find((scene) => scene.id === id)?.durationFrames ??
            0),
        0,
      );
      for (const frame of checkpointFrames(totalFrames)) {
        const value = evaluateFrame({
          project,
          compositionId: composition.id,
          frame,
        });
        const svg = renderStaticSvg(value);
        expect(svg).toContain(`width="${String(composition.width)}"`);
        expect(svg).toContain(`height="${String(composition.height)}"`);
        expect(svg).not.toMatch(/<script|foreignObject|href=["']https?:/iu);
        expect(
          value.nodes.every(
            (node) =>
              node.worldTransform.opacity >= 0 &&
              node.worldTransform.opacity <= 1 &&
              node.worldTransform.position.every(Number.isFinite),
          ),
        ).toBe(true);
        hashes[frameKey(name, frame)] = createHash("sha256")
          .update(svg)
          .digest("hex");
      }
    }
    expect(Object.keys(hashes)).toHaveLength(50);
    expect(templates.size).toBe(12);
    expect(ratios).toEqual(new Set(["1080x1920", "1920x1080", "1080x1080"]));
    await writeReleaseReport("visual-report.json", {
      fixtures: names.length,
      templates: [...templates].sort(),
      ratios: [...ratios].sort(),
      checkpoints: Object.keys(hashes).length,
      evaluatorSvgHashes: hashes,
    });
  });

  it("matches approved Chromium pixels and independently proves visible bounds", async () => {
    const { projects } = await fixtureProjects();
    const browser = await playwright.chromium.launch({ headless: true });
    const page = await browser.newPage();
    await page.route("**/*", (route) => route.abort("blockedbyclient"));
    const frameDirectory = resolve("test-results/visual/frames");
    await mkdir(frameDirectory, { recursive: true });
    const pixelHashes: Record<string, string> = {};
    let nodesChecked = 0;
    try {
      for (const { name, project } of projects) {
        const composition = project.compositions[0];
        if (composition === undefined) continue;
        const totalFrames = composition.sceneIds.reduce(
          (sum, id) =>
            sum +
            (project.scenes.find((scene) => scene.id === id)?.durationFrames ??
              0),
          0,
        );
        await page.setViewportSize({
          width: composition.width,
          height: composition.height,
        });
        for (const frame of checkpointFrames(totalFrames)) {
          const value = evaluateFrame({
            project,
            compositionId: composition.id,
            frame,
          });
          const svg = renderStaticSvg(value);
          const intentionallyInvisible = new Set(
            value.nodes
              .filter(
                ({ worldTransform }) =>
                  worldTransform.opacity === 0 ||
                  worldTransform.scale.some((scale) => scale === 0),
              )
              .map(({ id }) => id),
          );
          const textNodeIds = new Set(
            value.nodes
              .filter(({ type }) => type === "text")
              .map(({ id }) => id),
          );
          const safe = safeRect(composition);
          await page.setContent(
            `<style>html,body{margin:0;overflow:hidden}</style>${svg}`,
          );
          await page.evaluate(() => document.fonts.ready);
          const bounds = await page
            .locator("[data-node-id]")
            .evaluateAll((elements) =>
              elements
                .filter((element) => element.closest("defs") === null)
                .map((element) => {
                  const rect = element.getBoundingClientRect();
                  return {
                    id: element.getAttribute("data-node-id"),
                    x: rect.x,
                    y: rect.y,
                    width: rect.width,
                    height: rect.height,
                  };
                }),
            );
          expect(bounds.length).toBeGreaterThan(0);
          for (const bound of bounds) {
            expect(bound.id).not.toBeNull();
            if (bound.id === null || !intentionallyInvisible.has(bound.id)) {
              expect(
                bound.width,
                `${bound.id ?? "unknown"} width`,
              ).toBeGreaterThan(0);
              expect(
                bound.height,
                `${bound.id ?? "unknown"} height`,
              ).toBeGreaterThan(0);
            }
            expect(bound.x).toBeGreaterThanOrEqual(-1);
            expect(bound.y).toBeGreaterThanOrEqual(-1);
            expect(bound.x + bound.width).toBeLessThanOrEqual(
              composition.width + 1,
            );
            expect(bound.y + bound.height).toBeLessThanOrEqual(
              composition.height + 1,
            );
            if (bound.id !== null && textNodeIds.has(bound.id)) {
              expect(bound.x, `${bound.id} safe x`).toBeGreaterThanOrEqual(
                safe.x - 20,
              );
              expect(bound.y, `${bound.id} safe y`).toBeGreaterThanOrEqual(
                safe.y - 20,
              );
              expect(
                bound.x + bound.width,
                `${bound.id} safe right`,
              ).toBeLessThanOrEqual(safe.x + safe.width + 1);
              expect(
                bound.y + bound.height,
                `${bound.id} safe bottom`,
              ).toBeLessThanOrEqual(safe.y + safe.height + 1);
            }
            nodesChecked += 1;
          }
          const bytes = await page.locator("svg").screenshot({
            animations: "disabled",
            type: "png",
            path: resolve(
              frameDirectory,
              `${name.replace(/\.json$/u, "")}-${String(frame)}.png`,
            ),
          });
          pixelHashes[frameKey(name, frame)] = createHash("sha256")
            .update(bytes)
            .digest("hex");
        }
      }
    } finally {
      await browser.close();
    }
    await writeReleaseReport("visual-pixel-report.json", {
      checkpoints: Object.keys(pixelHashes).length,
      nodesChecked,
      approvedPixelHashes: pixelHashes,
    });
    expect(pixelHashes).toEqual(approvedPixelHashes);
  }, 120_000);
});
