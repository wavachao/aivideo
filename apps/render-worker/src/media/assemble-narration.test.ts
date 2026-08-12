import { describe, expect, it } from "vitest";

import { narrationArguments } from "./assemble-narration.js";

describe("narrationArguments", () => {
  it("pads and trims every segment before concatenating exact scene audio", () => {
    const args = narrationArguments({
      segments: [
        { audioPath: "/tmp/one.mp3", durationFrames: 90 },
        { audioPath: "/tmp/two.mp3", durationFrames: 150 },
      ],
      fps: 30,
      outputPath: "/tmp/narration.wav",
    });

    expect(args).toEqual(
      expect.arrayContaining([
        "-i",
        "/tmp/one.mp3",
        "-i",
        "/tmp/two.mp3",
        "-filter_complex",
        "[0:a]apad=whole_dur=3,atrim=duration=3[a0];[1:a]apad=whole_dur=5,atrim=duration=5[a1];[a0][a1]concat=n=2:v=0:a=1[out]",
        "-map",
        "[out]",
        "-c:a",
        "pcm_s16le",
        "/tmp/narration.wav",
      ]),
    );
  });

  it("rejects an empty segment list and invalid frame durations", () => {
    expect(() =>
      narrationArguments({
        segments: [],
        fps: 30,
        outputPath: "/tmp/narration.wav",
      }),
    ).toThrow("NARRATION_SEGMENTS_INVALID");
    expect(() =>
      narrationArguments({
        segments: [{ audioPath: "/tmp/one.mp3", durationFrames: 0 }],
        fps: 30,
        outputPath: "/tmp/narration.wav",
      }),
    ).toThrow("NARRATION_SEGMENTS_INVALID");
  });
});
