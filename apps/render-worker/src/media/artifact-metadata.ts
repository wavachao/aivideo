export interface ArtifactMetadataInput {
  readonly engineVersion: string;
  readonly chromiumVersion: string;
  readonly ffmpegVersion: string;
  readonly codec: string;
  readonly codecArguments: readonly string[];
  readonly revisionHash: string;
  readonly assetHashes: readonly string[];
  readonly fontHashes: readonly string[];
  readonly durationSeconds: number;
  readonly width: number;
  readonly height: number;
  readonly fps: number;
}

export const createArtifactMetadata = (input: ArtifactMetadataInput) => ({
  schemaVersion: 1 as const,
  ...input,
  assetHashes: [...input.assetHashes].sort(),
  fontHashes: [...input.fontHashes].sort(),
  codecArguments: [...input.codecArguments],
});
