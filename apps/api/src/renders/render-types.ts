export type RenderJobStatus =
  | "queued"
  | "rendering"
  | "encoding"
  | "uploading"
  | "succeeded"
  | "failed"
  | "cancelled";

export type ExportFormat = "mp4" | "webm" | "gif" | "png" | "svg" | "json";

export const ExportPresetSchema = z
  .object({
    format: z.enum(["mp4", "webm", "gif", "png", "svg", "json"]),
    resolution: z.union([z.literal(720), z.literal(1080)]),
    fps: z.union([z.literal(24), z.literal(25), z.literal(30)]),
    transparent: z.boolean(),
    frame: z.number().int().nonnegative(),
  })
  .strict();

export type ExportPreset = z.infer<typeof ExportPresetSchema>;

export interface RenderJob {
  readonly id: string;
  readonly workspaceId: string;
  readonly revisionId: string;
  readonly projectId: string;
  readonly compositionId: string;
  readonly preset: ExportPreset;
  readonly engineVersion: string;
  readonly idempotencyKey: string;
  readonly status: RenderJobStatus;
  readonly cancelRequested: boolean;
  readonly artifactKey?: string;
  readonly errorCode?: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export type RenderFindingCode =
  | "MISSING_FONT"
  | "MISSING_ASSET"
  | "MISSING_AUDIO"
  | "TEXT_OVERFLOW"
  | "TRANSPARENCY_UNSUPPORTED"
  | "FORMAT_UNSUPPORTED"
  | "FPS_UNSUPPORTED"
  | "FRAME_LIMIT_EXCEEDED"
  | "REVISION_CANCELLED"
  | "COMPOSITION_NOT_FOUND";

export interface RenderFinding {
  readonly code: RenderFindingCode;
  readonly targetId?: string;
  readonly detail: string;
}
import { z } from "zod";
