import { access, readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { ProjectSchema } from "../packages/schema/dist/index.js";
import { templateIds } from "../packages/templates/dist/index.js";

const required = [
  "test-results/release/visual-report.json",
  "test-results/release/visual-pixel-report.json",
  "test-results/release/security-report.json",
  "test-results/release/editor-performance.json",
  "test-results/release/editor-ui-performance.json",
  "test-results/release/api-performance.json",
  "test-results/release/render-performance.json",
  "test-results/render/release/release-60s-ffprobe.json",
  "test-results/render/release/release-60s-1080p.mp4",
  "test-results/render/task21/ffprobe.json",
  "test-results/render/task20/portrait-first.png",
  "test-results/render/task20/portrait-middle.png",
  "test-results/render/task20/portrait-last.png",
  "test-results/web/m04-export-desktop.png",
  "test-results/web/m04-export-narrow.png",
  "docs/evidence/m04-release.md",
  "docs/evidence/known-limitations.md",
  "tests/visual/approved-pixel-hashes.json",
];

const missing = [];
for (const path of required) {
  try {
    await access(resolve(path));
  } catch {
    missing.push(path);
  }
}
const fixtureDirectory = resolve("tests/e2e/fixtures");
const fixtures = await readdir(fixtureDirectory).catch(() => []);
const fixtureNames = fixtures.filter((name) => name.endsWith(".json")).sort();
if (fixtureNames.length !== 10)
  missing.push("tests/e2e/fixtures/[exactly-10-project-json]");

const projects = [];
for (const name of fixtureNames) {
  try {
    projects.push(
      ProjectSchema.parse(
        JSON.parse(await readFile(resolve(fixtureDirectory, name), "utf8")),
      ),
    );
  } catch {
    missing.push(`tests/e2e/fixtures/${name}#ProjectSchema`);
  }
}
const coveredTemplates = new Set(
  projects.flatMap((project) =>
    project.scenes.map(({ templateId }) => templateId),
  ),
);
if (templateIds.some((templateId) => !coveredTemplates.has(templateId)))
  missing.push("tests/e2e/fixtures/#all-12-templates");
const ratios = new Set(
  projects.flatMap((project) =>
    project.compositions.map(({ width, height }) => `${width}x${height}`),
  ),
);
for (const ratio of ["1080x1920", "1920x1080", "1080x1080"])
  if (!ratios.has(ratio)) missing.push(`tests/e2e/fixtures/#ratio-${ratio}`);
if (
  !projects.some((project) =>
    project.scenes.some((scene) =>
      scene.nodes.some(({ type }) => type === "chart"),
    ),
  )
)
  missing.push("tests/e2e/fixtures/#semantic-chart");
if (!projects.some(({ assets }) => assets.some(({ kind }) => kind === "svg")))
  missing.push("tests/e2e/fixtures/#svg-asset");
if (!projects.some(({ audioTracks }) => (audioTracks?.length ?? 0) > 0))
  missing.push("tests/e2e/fixtures/#audio");
if (!projects.some(({ captions }) => (captions?.length ?? 0) > 0))
  missing.push("tests/e2e/fixtures/#captions");
if (!projects.some(({ scenes }) => scenes.length === 20))
  missing.push("tests/e2e/fixtures/#20-scenes");
const reducedMotion = projects.find(({ id }) => id.includes("reduced-motion"));
if (
  reducedMotion === undefined ||
  reducedMotion.scenes.some((scene) =>
    scene.nodes.some(({ animations }) => animations.length > 0),
  )
)
  missing.push("tests/e2e/fixtures/#reduced-motion");

for (const reportPath of required.filter(
  (path) => path.endsWith("-report.json") || path.endsWith("performance.json"),
)) {
  try {
    const report = JSON.parse(await readFile(resolve(reportPath), "utf8"));
    if (report.status !== "passed") missing.push(`${reportPath}#status=passed`);
  } catch {
    // The missing-file entry above is sufficient.
  }
}

if (missing.length > 0) {
  console.error(`RELEASE_EVIDENCE_MISSING\n${missing.sort().join("\n")}`);
  process.exit(1);
}
console.log(`RELEASE_ACCEPTED fixtures=10 evidence=${required.length}`);
