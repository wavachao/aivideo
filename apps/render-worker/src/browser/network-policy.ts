export interface RenderNetworkPolicy {
  readonly renderOrigin: string;
  readonly assetOrigin: string;
}

interface RenderRequest extends RenderNetworkPolicy {
  readonly url: string;
  readonly resourceType: string;
}

export const isRenderRequestAllowed = (request: RenderRequest): boolean => {
  if (request.resourceType === "websocket") return false;
  let url: URL;
  try {
    url = new URL(request.url);
  } catch {
    return false;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  if (url.origin === request.renderOrigin) return true;
  return (
    url.origin === request.assetOrigin && request.resourceType !== "document"
  );
};
