export interface VideoPreset {
  readonly format: "mp4" | "webm";
  readonly fps: 24 | 25 | 30;
  readonly transparent: boolean;
}

export const videoArguments = (preset: VideoPreset): readonly string[] => {
  if (preset.format === "mp4" && preset.transparent)
    throw new Error("TRANSPARENCY_UNSUPPORTED");
  const common = [
    "-r",
    String(preset.fps),
    "-colorspace",
    "bt709",
    "-color_primaries",
    "bt709",
    "-color_trc",
    "bt709",
  ];
  return preset.format === "mp4"
    ? [
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        "18",
        "-pix_fmt",
        "yuv420p",
        ...common,
      ]
    : [
        "-c:v",
        "libvpx-vp9",
        "-crf",
        "24",
        "-b:v",
        "0",
        "-pix_fmt",
        preset.transparent ? "yuva420p" : "yuv420p",
        ...common,
      ];
};
