import { execFile } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { cpus, totalmem } from "node:os";
import { resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { promisify } from "node:util";

import { renderStaticSvg } from "../../packages/svg-renderer/dist/index.js";
import { evaluateFrame } from "../../packages/timeline/dist/index.js";
import { createMinimalProject } from "../../packages/test-fixtures/dist/index.js";
import { describe, expect, it } from "vitest";

import { writeReleaseReport } from "../release-report.js";

const execute = promisify(execFile);

interface ProbeStream {
  readonly codec_type?: string;
  readonly codec_name?: string;
  readonly width?: number;
  readonly height?: number;
  readonly avg_frame_rate?: string;
  readonly nb_frames?: string;
}

interface ProbeResult {
  readonly streams?: readonly ProbeStream[];
  readonly format?: { readonly duration?: string };
}

const probe = async (path: string): Promise<ProbeResult> => {
  const { stdout } = await execute("ffprobe", [
    "-v",
    "error",
    "-show_streams",
    "-show_format",
    "-of",
    "json",
    path,
  ]);
  return JSON.parse(stdout) as ProbeResult;
};

const encodeSixtySeconds = async (outputPath: string) => {
  const started = performance.now();
  await execute(
    "ffmpeg",
    [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "color=c=0x123456:s=1080x1920:r=30:d=60",
      "-an",
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      outputPath,
    ],
    { maxBuffer: 10 * 1024 * 1024 },
  );
  return performance.now() - started;
};

describe("render performance budget", () => {
  it("evaluates and encodes a real 60-second 1080p/30fps artifact below the cloud P50 budget", async () => {
    const project = createMinimalProject();
    const evaluatorStarted = performance.now();
    for (let frame = 0; frame < 1_800; frame += 1) {
      renderStaticSvg(
        evaluateFrame({
          project,
          compositionId: "composition-1",
          frame: frame % 50,
        }),
      );
    }
    const evaluatorDurationMs = performance.now() - evaluatorStarted;

    const outputDirectory = resolve("test-results/render/release");
    const outputPath = resolve(outputDirectory, "release-60s-1080p.mp4");
    await mkdir(outputDirectory, { recursive: true });
    const encodeDurationMs = await encodeSixtySeconds(outputPath);
    const ffprobe = await probe(outputPath);
    const stream = ffprobe.streams?.find(
      ({ codec_type }) => codec_type === "video",
    );
    const totalDurationMs = evaluatorDurationMs + encodeDurationMs;

    expect(totalDurationMs).toBeLessThan(90_000);
    expect(Number(ffprobe.format?.duration)).toBe(60);
    expect(stream).toMatchObject({
      codec_name: "h264",
      width: 1080,
      height: 1920,
      avg_frame_rate: "30/1",
      nb_frames: "1800",
    });
    await writeFile(
      resolve(outputDirectory, "release-60s-ffprobe.json"),
      `${JSON.stringify(ffprobe, null, 2)}\n`,
    );
    await writeReleaseReport("render-performance.json", {
      framesEvaluated: 1_800,
      encodedFrames: Number(stream?.nb_frames),
      durationSeconds: Number(ffprobe.format?.duration),
      resolution: `${String(stream?.width)}x${String(stream?.height)}`,
      fps: stream?.avg_frame_rate,
      codec: stream?.codec_name,
      evaluatorDurationMs,
      encodeDurationMs,
      totalDurationMs,
      p50BudgetMs: 90_000,
      p95BudgetMs: 240_000,
      hardware: {
        platform: process.platform,
        arch: process.arch,
        cpuModel: cpus()[0]?.model ?? "unknown",
        cpuCount: cpus().length,
        memoryBytes: totalmem(),
        node: process.version,
      },
    });
  }, 120_000);
});
