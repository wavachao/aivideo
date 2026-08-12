import {
  HeadObjectCommand,
  PutObjectCommand,
  type S3Client,
} from "@aws-sdk/client-s3";

export interface StoredAssetInput {
  readonly key: string;
  readonly bytes: Uint8Array;
  readonly mediaType: string;
}

export interface AssetStore {
  put(input: StoredAssetInput): Promise<void>;
  has(key: string): Promise<boolean>;
}

export class InMemoryAssetStore implements AssetStore {
  private readonly objects = new Map<string, Buffer>();

  put(input: StoredAssetInput): Promise<void> {
    this.objects.set(input.key, Buffer.from(input.bytes));
    return Promise.resolve();
  }

  has(key: string): Promise<boolean> {
    return Promise.resolve(this.objects.has(key));
  }

  keys(): string[] {
    return [...this.objects.keys()].sort();
  }

  read(key: string): Buffer | undefined {
    const value = this.objects.get(key);
    return value === undefined ? undefined : Buffer.from(value);
  }
}

export class S3AssetStore implements AssetStore {
  constructor(
    private readonly client: S3Client,
    private readonly bucket: string,
  ) {}

  async put(input: StoredAssetInput): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: input.key,
        Body: input.bytes,
        ContentType: input.mediaType,
      }),
    );
  }

  async has(key: string): Promise<boolean> {
    try {
      await this.client.send(
        new HeadObjectCommand({ Bucket: this.bucket, Key: key }),
      );
      return true;
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "$metadata" in error &&
        (error as { $metadata?: { httpStatusCode?: number } }).$metadata
          ?.httpStatusCode === 404
      )
        return false;
      throw error;
    }
  }
}
