import {
  sanitizeSvg,
  sha256,
  type SanitizationFindingCode,
  SvgSecurityError,
  type SvgSecurityErrorCode,
} from "@scenesvg/asset-security";

import type { AssetStore } from "./asset-store.js";

export const ASSET_LIMITS = {
  rasterBytes: 10 * 1024 * 1024,
  audioBytes: 100 * 1024 * 1024,
} as const;

export type AssetRejectionFinding =
  | "ASSET_EMPTY"
  | "ASSET_TOO_LARGE"
  | "CONTENT_TYPE_UNSUPPORTED"
  | "CONTENT_TYPE_MISMATCH"
  | SanitizationFindingCode
  | SvgSecurityErrorCode;

export class AssetRejectedError extends Error {
  constructor(readonly finding: AssetRejectionFinding) {
    super("ASSET_REJECTED");
    this.name = "AssetRejectedError";
  }
}

export interface AssetUploadInput {
  readonly workspaceId: string;
  readonly fileName: string;
  readonly mediaType: string;
  readonly bytes: Uint8Array;
}

export interface UploadedAsset {
  readonly id: string;
  readonly kind: "image" | "audio";
  readonly mediaType: string;
  readonly byteLength: number;
  readonly sha256: string;
  readonly renderKey: string;
}

const startsWith = (bytes: Uint8Array, signature: readonly number[]): boolean =>
  signature.every((value, index) => bytes[index] === value);

const rasterSignatureMatches = (mediaType: string, bytes: Uint8Array) => {
  if (mediaType === "image/png")
    return startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (mediaType === "image/jpeg") return startsWith(bytes, [0xff, 0xd8, 0xff]);
  if (mediaType === "image/webp")
    return (
      startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
    );
  return false;
};

const audioSignatureMatches = (mediaType: string, bytes: Uint8Array) => {
  if (mediaType === "audio/mpeg")
    return (
      startsWith(bytes, [0x49, 0x44, 0x33]) ||
      (bytes[0] === 0xff && (bytes[1] ?? 0) >= 0xe0)
    );
  if (mediaType === "audio/wav" || mediaType === "audio/x-wav")
    return (
      String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WAVE"
    );
  if (mediaType === "audio/mp4" || mediaType === "audio/x-m4a")
    return String.fromCharCode(...bytes.slice(4, 8)) === "ftyp";
  return false;
};

const inspectedKind = (
  mediaType: string,
  bytes: Uint8Array,
): "image" | "audio" => {
  if (mediaType.startsWith("image/")) {
    if (bytes.byteLength > ASSET_LIMITS.rasterBytes)
      throw new AssetRejectedError("ASSET_TOO_LARGE");
    if (!rasterSignatureMatches(mediaType, bytes))
      throw new AssetRejectedError("CONTENT_TYPE_MISMATCH");
    return "image";
  }
  if (mediaType.startsWith("audio/")) {
    if (bytes.byteLength > ASSET_LIMITS.audioBytes)
      throw new AssetRejectedError("ASSET_TOO_LARGE");
    if (!audioSignatureMatches(mediaType, bytes))
      throw new AssetRejectedError("CONTENT_TYPE_MISMATCH");
    return "audio";
  }
  throw new AssetRejectedError("CONTENT_TYPE_UNSUPPORTED");
};

export class AssetService {
  constructor(private readonly store: AssetStore) {}

  async upload(input: AssetUploadInput): Promise<UploadedAsset> {
    if (input.bytes.byteLength === 0)
      throw new AssetRejectedError("ASSET_EMPTY");
    if (input.mediaType === "image/svg+xml") return this.uploadSvg(input);
    const kind = inspectedKind(input.mediaType, input.bytes);
    const hash = sha256(input.bytes);
    const renderKey = `render/${hash}/asset`;
    await this.store.put({
      key: renderKey,
      bytes: input.bytes,
      mediaType: input.mediaType,
    });
    return {
      id: `asset_${hash.slice(0, 24)}`,
      kind,
      mediaType: input.mediaType,
      byteLength: input.bytes.byteLength,
      sha256: hash,
      renderKey,
    };
  }

  private async uploadSvg(input: AssetUploadInput): Promise<UploadedAsset> {
    const rawHash = sha256(input.bytes);
    await this.store.put({
      key: `quarantine/${rawHash}/original`,
      bytes: input.bytes,
      mediaType: input.mediaType,
    });
    try {
      const sanitized = sanitizeSvg(Buffer.from(input.bytes).toString("utf8"));
      const finding =
        sanitized.removed.find(({ code }) => code === "FOREIGN_NAMESPACE")
          ?.code ?? sanitized.removed[0]?.code;
      if (finding !== undefined) throw new AssetRejectedError(finding);
      const bytes = Buffer.from(sanitized.markup);
      const renderKey = `render/${sanitized.sha256}/asset.svg`;
      await this.store.put({
        key: renderKey,
        bytes,
        mediaType: input.mediaType,
      });
      return {
        id: `asset_${sanitized.sha256.slice(0, 24)}`,
        kind: "image",
        mediaType: input.mediaType,
        byteLength: bytes.byteLength,
        sha256: sanitized.sha256,
        renderKey,
      };
    } catch (error) {
      if (error instanceof AssetRejectedError) throw error;
      if (error instanceof SvgSecurityError)
        throw new AssetRejectedError(error.code);
      throw error;
    }
  }
}
