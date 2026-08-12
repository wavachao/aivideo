export type AssetResolver = (assetId: string) => boolean | Promise<boolean>;

export class RenderAssetError extends Error {
  readonly code = "RENDER_ASSET_MISSING" as const;

  constructor(readonly targetId: string) {
    super("RENDER_ASSET_MISSING");
    this.name = "RenderAssetError";
  }
}

export const waitForAssets = async (
  assetIds: readonly string[],
  resolve: AssetResolver,
): Promise<void> => {
  for (const assetId of [...new Set(assetIds)]) {
    if (!(await resolve(assetId))) throw new RenderAssetError(assetId);
  }
};
