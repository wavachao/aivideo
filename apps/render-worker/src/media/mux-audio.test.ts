import { describe, expect, it } from "vitest";

import { muxAudioArguments } from "./mux-audio.js";

describe("muxAudioArguments", () => {
  it("ducks music under narration and maps the mixed audio", () => {
    const args = muxAudioArguments({
      videoPath: "/tmp/video.mp4",
      narrationPath: "/tmp/narration.wav",
      musicPath: "/tmp/music.wav",
      outputPath: "/tmp/output.mp4",
    });

    expect(args).toContain(
      "[2:a][1:a]sidechaincompress=threshold=0.05:ratio=8[ducked];[1:a][ducked]amix=inputs=2[a]",
    );
    expect(args).toEqual(expect.arrayContaining(["-map", "[a]", "-shortest"]));
  });

  it("maps narration directly when music is absent", () => {
    expect(
      muxAudioArguments({
        videoPath: "/tmp/video.mp4",
        narrationPath: "/tmp/narration.wav",
        outputPath: "/tmp/output.mp4",
      }),
    ).toEqual(expect.arrayContaining(["-map", "1:a"]));
  });
});
