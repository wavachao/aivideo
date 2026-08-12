import { createHash } from "node:crypto";

import type { Project } from "@scenesvg/schema";

import type {
  ExportFormat,
  ExportPreset,
  RenderFinding,
} from "./render-types.js";

export type { ExportPreset } from "./render-types.js";

const formats = new Set<ExportFormat>([
  "mp4",
  "webm",
  "gif",
  "png",
  "svg",
  "json",
]);
const frameRates = new Set([24, 25, 30]);
const videoFormats = new Set<ExportFormat>(["mp4", "webm", "gif"]);

interface PreflightInput {
  readonly project: Project;
  readonly revisionId: string;
  readonly compositionId: string;
  readonly preset: unknown;
  readonly engineVersion: string;
  readonly availableAssetIds: ReadonlySet<string>;
  readonly availableFontFamilies: ReadonlySet<string>;
  readonly cancelledRevisionIds: ReadonlySet<string>;
}

interface IdempotencyInput {
  readonly revisionId: string;
  readonly compositionId: string;
  readonly preset: ExportPreset;
  readonly engineVersion: string;
}

const finding = (
  code: RenderFinding["code"],
  detail: string,
  targetId?: string,
): RenderFinding => ({
  code,
  detail,
  ...(targetId === undefined ? {} : { targetId }),
});

const presetProperty = (preset: unknown, property: string): unknown =>
  typeof preset === "object" && preset !== null && property in preset
    ? (preset as Record<string, unknown>)[property]
    : undefined;

const formatFindings = (preset: unknown): RenderFinding[] => {
  const format = presetProperty(preset, "format");
  const fps = presetProperty(preset, "fps");
  const transparent = presetProperty(preset, "transparent");
  const result: RenderFinding[] = [];
  if (typeof format !== "string" || !formats.has(format as ExportFormat))
    result.push(
      finding("FORMAT_UNSUPPORTED", "Choose a supported export format."),
    );
  if (typeof fps !== "number" || !frameRates.has(fps))
    result.push(finding("FPS_UNSUPPORTED", "Choose 24, 25, or 30 fps."));
  if (transparent === true && format !== "webm" && format !== "png")
    result.push(
      finding(
        "TRANSPARENCY_UNSUPPORTED",
        "Transparent export is available for WebM or PNG.",
      ),
    );
  return result;
};

const fontFindings = (input: PreflightInput): RenderFinding[] =>
  [...new Set(Object.values(input.project.brand.fonts))].flatMap((font) =>
    input.availableFontFamilies.has(font)
      ? []
      : [finding("MISSING_FONT", `Install or replace font: ${font}`, font)],
  );

const assetFindings = (input: PreflightInput): RenderFinding[] => {
  const missing = input.project.assets.filter(
    ({ id }) => !input.availableAssetIds.has(id),
  );
  const findings = missing.map(({ id }) =>
    finding("MISSING_ASSET", `Restore or replace asset: ${id}`, id),
  );
  for (const track of input.project.audioTracks ?? []) {
    if (
      track.assetId === undefined ||
      !input.availableAssetIds.has(track.assetId)
    )
      findings.push(
        finding(
          "MISSING_AUDIO",
          `Restore or replace audio track: ${track.id}`,
          track.id,
        ),
      );
  }
  return findings;
};

const overflowFindings = (input: PreflightInput): RenderFinding[] => {
  const composition = input.project.compositions.find(
    ({ id }) => id === input.compositionId,
  );
  if (composition === undefined) return [];
  return input.project.scenes.flatMap(({ nodes }) =>
    nodes.flatMap((node) => {
      if (node.type !== "text") return [];
      const estimatedWidth =
        Array.from(node.props.text).length * node.props.fontSize * 0.55;
      const lines = Math.ceil(estimatedWidth / node.props.maxWidth);
      const bottom =
        node.props.y + lines * node.props.fontSize * node.props.lineHeight;
      return bottom > composition.height
        ? [
            finding(
              "TEXT_OVERFLOW",
              `Shorten or resize overflowing text: ${node.id}`,
              node.id,
            ),
          ]
        : [];
    }),
  );
};

const frameFindings = (input: PreflightInput): RenderFinding[] => {
  const composition = input.project.compositions.find(
    ({ id }) => id === input.compositionId,
  );
  if (composition === undefined)
    return [
      finding(
        "COMPOSITION_NOT_FOUND",
        "Choose an existing project composition.",
        input.compositionId,
      ),
    ];
  const frames = composition.sceneIds.reduce(
    (total, sceneId) =>
      total +
      (input.project.scenes.find(({ id }) => id === sceneId)?.durationFrames ??
        0),
    0,
  );
  return frames > 3_600
    ? [
        finding(
          "FRAME_LIMIT_EXCEEDED",
          "Split the export so it is at most 120 seconds at 30 fps.",
        ),
      ]
    : [];
};

export const runRenderPreflight = (input: PreflightInput) => {
  const findings = [
    ...formatFindings(input.preset),
    ...fontFindings(input),
    ...assetFindings(input),
    ...overflowFindings(input),
    ...frameFindings(input),
  ];
  if (input.cancelledRevisionIds.has(input.revisionId))
    findings.push(
      finding(
        "REVISION_CANCELLED",
        "Restore the revision before exporting it.",
        input.revisionId,
      ),
    );
  return { ok: findings.length === 0, findings } as const;
};

export const renderIdempotencyKey = (input: IdempotencyInput): string =>
  createHash("sha256")
    .update(
      JSON.stringify([
        input.revisionId,
        input.compositionId,
        input.preset,
        input.engineVersion,
      ]),
    )
    .digest("hex");

export const isVideoPreset = (preset: ExportPreset): boolean =>
  videoFormats.has(preset.format);
