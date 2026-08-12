import { describe, expect, it } from "vitest";

import { videoArguments } from "./export-preset.js";

describe("videoArguments", () => {
  it("builds exact H.264 and VP9 arguments as arrays", () => {
    expect(
      videoArguments({ format: "mp4", fps: 30, transparent: false }),
    ).toEqual(
      expect.arrayContaining([
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-colorspace",
        "bt709",
      ]),
    );
    expect(
      videoArguments({ format: "webm", fps: 25, transparent: true }),
    ).toEqual(
      expect.arrayContaining(["-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p"]),
    );
  });

  it("rejects transparent MP4", () => {
    expect(() =>
      videoArguments({ format: "mp4", fps: 30, transparent: true }),
    ).toThrow("TRANSPARENCY_UNSUPPORTED");
  });
});
