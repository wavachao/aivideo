import { createMinimalProject } from "@scenesvg/test-fixtures";
import { describe, expect, it } from "vitest";

import {
  renderIdempotencyKey,
  runRenderPreflight,
  type ExportPreset,
} from "./render-preflight.js";

const project = createMinimalProject();
const compositionId = project.compositions[0]?.id ?? "missing-composition";
const availableFonts = new Set(Object.values(project.brand.fonts));

const preset = (format: ExportPreset["format"]): ExportPreset => ({
  format,
  resolution: 1080,
  fps: 30,
  transparent: format === "webm",
  frame: 0,
});

const preflight = (overrides: Record<string, unknown> = {}) =>
  runRenderPreflight({
    project,
    revisionId: `${project.id}:revision:0`,
    compositionId,
    preset: preset("mp4"),
    engineVersion: "engine-1",
    availableAssetIds: new Set(project.assets.map(({ id }) => id)),
    availableFontFamilies: availableFonts,
    cancelledRevisionIds: new Set(),
    ...overrides,
  });

describe("runRenderPreflight", () => {
  it.each(["mp4", "webm", "png", "svg", "json"] as const)(
    "accepts a valid %s preset",
    (format) => {
      expect(preflight({ preset: preset(format) })).toMatchObject({
        ok: true,
        findings: [],
      });
    },
  );

  it("returns all missing font, asset, and audio findings", () => {
    const asset = {
      id: "asset-audio",
      kind: "audio" as const,
      mediaType: "audio/wav",
      sha256: "a".repeat(64),
      byteLength: 100,
    };
    const withMedia = {
      ...project,
      assets: [asset],
      audioTracks: [
        {
          id: "audio-track",
          assetId: asset.id,
          fileName: "tone.wav",
          mediaType: "audio/wav",
          byteLength: 100,
          startFrame: 0,
          durationFrames: 30,
          volume: 1,
        },
      ],
    };
    const result = preflight({
      project: withMedia,
      availableAssetIds: new Set(),
      availableFontFamilies: new Set(),
    });

    expect(result.ok).toBe(false);
    expect(result.findings.map(({ code }) => code)).toEqual(
      expect.arrayContaining([
        "MISSING_FONT",
        "MISSING_ASSET",
        "MISSING_AUDIO",
      ]),
    );
  });

  it("reports text overflow, incompatible transparency, fps, and frame limits", () => {
    const overflowing = structuredClone(project);
    const text = overflowing.scenes[1]?.nodes[0];
    if (text?.type !== "text") throw new Error("Fixture text node is missing.");
    text.props.text = "超长文本".repeat(1_000);
    const longScene = overflowing.scenes[0];
    if (longScene === undefined) throw new Error("Fixture scene is missing.");
    longScene.durationFrames = 4_000;

    const result = preflight({
      project: overflowing,
      preset: { ...preset("mp4"), transparent: true, fps: 60 },
    });
    expect(result.findings.map(({ code }) => code)).toEqual(
      expect.arrayContaining([
        "TEXT_OVERFLOW",
        "TRANSPARENCY_UNSUPPORTED",
        "FPS_UNSUPPORTED",
        "FRAME_LIMIT_EXCEEDED",
      ]),
    );
  });

  it("rejects cancelled revisions and unsupported formats", () => {
    const revisionId = `${project.id}:revision:0`;
    expect(
      preflight({
        revisionId,
        cancelledRevisionIds: new Set([revisionId]),
        preset: { ...preset("mp4"), format: "mov" },
      }).findings.map(({ code }) => code),
    ).toEqual(
      expect.arrayContaining(["REVISION_CANCELLED", "FORMAT_UNSUPPORTED"]),
    );
  });

  it("creates a stable key from revision, composition, preset, and engine", () => {
    const input = {
      revisionId: `${project.id}:revision:0`,
      compositionId,
      preset: preset("mp4"),
      engineVersion: "engine-1",
    };
    const first = renderIdempotencyKey(input);

    expect(first).toHaveLength(64);
    expect(renderIdempotencyKey(input)).toBe(first);
    expect(
      renderIdempotencyKey({ ...input, engineVersion: "engine-2" }),
    ).not.toBe(first);
  });
});
