import { access, readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

describe("release render artifacts", () => {
  it("retains first, middle, last frames and valid ffprobe metadata", async () => {
    for (const name of [
      "portrait-first.png",
      "portrait-middle.png",
      "portrait-last.png",
    ])
      await expect(
        access(resolve("test-results/render/task20", name)),
      ).resolves.toBeUndefined();
    const probe = JSON.parse(
      await readFile(
        resolve("test-results/render/task21/ffprobe.json"),
        "utf8",
      ),
    ) as {
      streams?: {
        codec_type?: string;
        codec_name?: string;
        nb_frames?: string;
      }[];
    };
    expect(probe.streams).toContainEqual(
      expect.objectContaining({
        codec_type: "video",
        codec_name: "h264",
        nb_frames: "90",
      }),
    );
    expect(probe.streams).toContainEqual(
      expect.objectContaining({ codec_type: "audio", codec_name: "aac" }),
    );
  });
});
