import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const renderDirectory = resolve(process.cwd(), "../../infra/render");

describe("render container reproducibility", () => {
  it("pins the base image, encoder, and every declared font package", async () => {
    const dockerfile = await readFile(
      resolve(renderDirectory, "Dockerfile"),
      "utf8",
    );
    const manifest = await readFile(
      resolve(renderDirectory, "fonts.json"),
      "utf8",
    );

    expect(dockerfile).toMatch(/^FROM ubuntu@sha256:[a-f0-9]{64}$/m);
    expect(dockerfile).toContain("ffmpeg=7:6.1.1-3ubuntu5");
    for (const [packageName, version] of [
      ["fonts-inter", "4.0+ds-1"],
      ["fonts-ibm-plex", "6.1.1-1"],
      ["fonts-noto-cjk", "1:20230817+repack1-3"],
    ] as const) {
      expect(manifest).toContain(`"package": "${packageName}"`);
      expect(manifest).toContain(`"version": "${version}"`);
      expect(dockerfile).toContain(`${packageName}=${version}`);
    }
  });
});
