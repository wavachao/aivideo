import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import { format } from "prettier";

const reportPath = resolve("test-results/release/visual-pixel-report.json");
const baselinePath = resolve("tests/visual/approved-pixel-hashes.json");
const report = JSON.parse(await readFile(reportPath, "utf8"));
if (
  report.status !== "passed" ||
  report.checkpoints !== 50 ||
  typeof report.approvedPixelHashes !== "object" ||
  report.approvedPixelHashes === null ||
  Object.keys(report.approvedPixelHashes).length !== 50
)
  throw new Error("VISUAL_APPROVAL_REPORT_INVALID");

const serialized = await format(JSON.stringify(report.approvedPixelHashes), {
  parser: "json",
});
await writeFile(baselinePath, serialized);
console.log("VISUAL_BASELINES_APPROVED checkpoints=50");
