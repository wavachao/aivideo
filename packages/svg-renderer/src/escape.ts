const SAFE_REFERENCE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export const controlledAssetUrl = (assetId: string): string => {
  if (!SAFE_REFERENCE.test(assetId)) {
    throw new Error("Asset reference is not controlled.");
  }
  return `asset://${assetId}`;
};

export const localUrlReference = (id: string): string => {
  if (!SAFE_REFERENCE.test(id)) {
    throw new Error("SVG reference is not controlled.");
  }
  return `url(#${id})`;
};
