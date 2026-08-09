import {
  svgAttackFixtures,
  validLocalReferenceSvg,
} from "@scenesvg/test-fixtures";
import { describe, expect, it } from "vitest";

import { InMemoryAssetStore } from "./asset-store.js";
import { AssetRejectedError, AssetService } from "./asset-service.js";

describe("AssetService", () => {
  it("quarantines the original and exposes only sanitized SVG", async () => {
    const store = new InMemoryAssetStore();
    const service = new AssetService(store);
    const result = await service.upload({
      workspaceId: "workspace-a",
      fileName: "safe.svg",
      mediaType: "image/svg+xml",
      bytes: Buffer.from(validLocalReferenceSvg),
    });

    expect(result.id).toMatch(/^asset_[a-f0-9]{24}$/u);
    expect(result.sha256).toMatch(/^[a-f0-9]{64}$/u);
    expect(store.keys()).toEqual(
      expect.arrayContaining([
        expect.stringContaining("quarantine/"),
        expect.stringContaining("render/"),
      ]),
    );
    expect(store.read(result.renderKey)?.toString()).toContain(
      "url(#user-content-gradient)",
    );
  });

  it.each(svgAttackFixtures)(
    "quarantines and rejects $name without a render object",
    async ({ markup, finding }) => {
      const store = new InMemoryAssetStore();
      const service = new AssetService(store);
      const upload = service.upload({
        workspaceId: "workspace-a",
        fileName: "attack.svg",
        mediaType: "image/svg+xml",
        bytes: Buffer.from(markup),
      });

      await expect(upload).rejects.toBeInstanceOf(AssetRejectedError);
      await expect(upload).rejects.toMatchObject({ finding });
      expect(
        store.keys().filter((key) => key.startsWith("quarantine/")),
      ).toHaveLength(1);
      expect(store.keys().filter((key) => key.startsWith("render/"))).toEqual(
        [],
      );
    },
  );

  it("checks declared type against raster signatures", async () => {
    const store = new InMemoryAssetStore();
    const service = new AssetService(store);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

    await expect(
      service.upload({
        workspaceId: "workspace-a",
        fileName: "image.png",
        mediaType: "image/png",
        bytes: png,
      }),
    ).resolves.toMatchObject({ mediaType: "image/png" });
    await expect(
      service.upload({
        workspaceId: "workspace-a",
        fileName: "fake.png",
        mediaType: "image/png",
        bytes: Buffer.from("not a png"),
      }),
    ).rejects.toMatchObject({ finding: "CONTENT_TYPE_MISMATCH" });
  });

  it("accepts supported audio and enforces explicit media limits", async () => {
    const service = new AssetService(new InMemoryAssetStore());
    const wav = Buffer.alloc(12);
    wav.write("RIFF", 0, "ascii");
    wav.write("WAVE", 8, "ascii");

    await expect(
      service.upload({
        workspaceId: "workspace-a",
        fileName: "voice.wav",
        mediaType: "audio/wav",
        bytes: wav,
      }),
    ).resolves.toMatchObject({ kind: "audio", mediaType: "audio/wav" });
    await expect(
      service.upload({
        workspaceId: "workspace-a",
        fileName: "large.png",
        mediaType: "image/png",
        bytes: Buffer.alloc(10 * 1024 * 1024 + 1),
      }),
    ).rejects.toMatchObject({ finding: "ASSET_TOO_LARGE" });
    await expect(
      service.upload({
        workspaceId: "workspace-a",
        fileName: "document.pdf",
        mediaType: "application/pdf",
        bytes: Buffer.from("pdf"),
      }),
    ).rejects.toMatchObject({ finding: "CONTENT_TYPE_UNSUPPORTED" });
  });
});
