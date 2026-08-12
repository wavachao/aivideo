import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { captureFrame } from "./capture-frame.js";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  const { rm } = await import("node:fs/promises");
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((path) => rm(path, { recursive: true, force: true })),
  );
});

describe("captureFrame", () => {
  it("waits for the exact ready flag and hashes a lossless PNG", async () => {
    const directory = await mkdtemp(join(tmpdir(), "scenesvg-capture-test-"));
    temporaryDirectories.push(directory);
    const path = join(directory, "frame.png");
    const bytes = Buffer.from("synthetic-png");
    const page = {
      setViewportSize: vi.fn().mockResolvedValue(undefined),
      goto: vi.fn().mockResolvedValue(undefined),
      waitForFunction: vi.fn().mockResolvedValue(undefined),
      screenshot: vi.fn(async ({ path: target }: { path: string }) => {
        await writeFile(target, bytes);
      }),
    };
    const result = await captureFrame({
      page,
      url: "http://127.0.0.1:4173/__render/revision/composition?frame=0&token=token",
      path,
      width: 1080,
      height: 1920,
      timeoutMs: 5_000,
    });

    expect(result).toEqual({
      path,
      sha256:
        "294ad7145322ec19f8250cca8480a933f1ce8c9e2ad1038e7ae8930d55a6598a",
      width: 1080,
      height: 1920,
    });
    expect(page.waitForFunction).toHaveBeenCalledWith(
      expect.any(Function),
      undefined,
      { timeout: 5_000 },
    );
    await expect(readFile(path)).resolves.toEqual(bytes);
  });
});
