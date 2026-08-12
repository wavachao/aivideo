export interface StoredArtifact {
  readonly key: string;
  readonly sha256: string;
}

export interface ArtifactStore {
  existing(jobId: string): Promise<StoredArtifact | null>;
  upload(jobId: string, localPath: string): Promise<StoredArtifact>;
  isReadable(artifact: StoredArtifact): Promise<boolean>;
}
