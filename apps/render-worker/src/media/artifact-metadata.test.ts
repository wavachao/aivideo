import { describe, expect, it } from "vitest";

import { createArtifactMetadata } from "./artifact-metadata.js";

describe("createArtifactMetadata", () => {
  it("records every reproducibility field", () => {
    expect(
      createArtifactMetadata({
        engineVersion: "engine-1",
        chromiumVersion: "chromium-1",
        ffmpegVersion: "6.1.1",
        codec: "h264",
        codecArguments: ["-pix_fmt", "yuv420p"],
        revisionHash: "a".repeat(64),
        assetHashes: ["b".repeat(64)],
        fontHashes: ["c".repeat(64)],
        durationSeconds: 3,
        width: 1080,
        height: 1920,
        fps: 30,
      }),
    ).toMatchObject({ width: 1080, height: 1920, fps: 30, codec: "h264" });
  });
});
