import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { encodeVideo } from "./encode-video.js";
import { ffprobe } from "./ffprobe.js";

const artifactDirectory = resolve(
  process.cwd(),
  "../../test-results/render/task21",
);
const sourceFrame = resolve(
  process.cwd(),
  "../../test-results/render/task20/portrait-middle.png",
);
const audioPath = resolve(
  process.cwd(),
  "../../packages/test-fixtures/assets/synthetic-tone.wav",
);

beforeAll(async () => {
  await rm(artifactDirectory, { recursive: true, force: true });
  await mkdir(artifactDirectory, { recursive: true });
  await Promise.all(
    Array.from({ length: 90 }, async (_, index) => {
      const name = `frame-${String(index).padStart(4, "0")}.png`;
      await cp(sourceFrame, resolve(artifactDirectory, name));
    }),
  );
});

describe("encodeVideo integration", () => {
  it("encodes 90 portrait frames with one H.264 video and AAC audio stream", async () => {
    const outputPath = resolve(artifactDirectory, "synthetic-3s.mp4");
    await encodeVideo({
      framePattern: resolve(artifactDirectory, "frame-%04d.png"),
      outputPath,
      audioPath,
      preset: { format: "mp4", fps: 30, transparent: false },
    });
    const probe = await ffprobe(outputPath);
    await writeFile(
      resolve(artifactDirectory, "ffprobe.json"),
      JSON.stringify(probe, null, 2),
    );
    const parsed = probe as {
      streams?: {
        codec_type?: string;
        codec_name?: string;
        width?: number;
        height?: number;
        duration?: string;
        nb_frames?: string;
      }[];
      format?: { duration?: string };
    };
    const video = parsed.streams?.find(
      ({ codec_type }) => codec_type === "video",
    );
    const audio = parsed.streams?.find(
      ({ codec_type }) => codec_type === "audio",
    );
    expect(video).toMatchObject({
      codec_name: "h264",
      width: 1080,
      height: 1920,
      nb_frames: "90",
    });
    expect(audio?.codec_name).toBe("aac");
    expect(Number(parsed.format?.duration)).toBeCloseTo(3, 1);
    expect((await readFile(outputPath)).byteLength).toBeGreaterThan(1_000);
  }, 120_000);
});
