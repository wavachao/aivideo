import { mkdir, readdir, rm, utimes, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import {
  createJobTempDirectory,
  removeJobTempDirectory,
  sweepOrphanedJobDirectories,
} from "./cleanup.js";

describe("render job recovery", () => {
  it("creates per-job directories and only sweeps stale SceneSVG children", async () => {
    const root = resolve(
      process.cwd(),
      "../../test-results/render/task22-temp",
    );
    await rm(root, { recursive: true, force: true });
    await mkdir(root, { recursive: true });
    const stale = await createJobTempDirectory(root, "stale");
    const fresh = await createJobTempDirectory(root, "fresh");
    const unrelated = resolve(root, "keep-me");
    await mkdir(unrelated, { recursive: true });
    await writeFile(resolve(stale, "frame.png"), "stale");
    const old = new Date(Date.now() - 120_000);
    await utimes(stale, old, old);

    const removed = await sweepOrphanedJobDirectories(root, 60_000, Date.now());

    expect(removed).toEqual([stale]);
    await expect(readdir(fresh)).resolves.toEqual([]);
    await expect(readdir(unrelated)).resolves.toEqual([]);
  });

  it("refuses to recursively remove paths outside a job directory", async () => {
    await expect(
      removeJobTempDirectory("/tmp/not-a-render-job"),
    ).rejects.toThrow("UNSAFE_TEMP_DIRECTORY");
  });
});
