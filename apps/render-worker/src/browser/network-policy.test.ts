import { describe, expect, it } from "vitest";

import { isRenderRequestAllowed } from "./network-policy.js";

const policy = {
  renderOrigin: "http://127.0.0.1:4173",
  assetOrigin: "http://127.0.0.1:9000",
};

describe("isRenderRequestAllowed", () => {
  it.each([
    ["http://127.0.0.1:4173/__render/revision/composition", "document"],
    ["http://127.0.0.1:4173/assets/app.js", "script"],
    ["http://127.0.0.1:9000/render/hash/asset.svg", "image"],
  ] as const)("allows controlled %s", (url, resourceType) => {
    expect(isRenderRequestAllowed({ url, resourceType, ...policy })).toBe(true);
  });

  it.each([
    ["https://public.example/file", "image"],
    ["http://127.0.0.1:9000/redirect", "document"],
    ["ws://127.0.0.1:4173/socket", "websocket"],
    ["wss://public.example/socket", "websocket"],
    ["data:text/html,<script>alert(1)</script>", "document"],
    ["file:///etc/passwd", "document"],
  ] as const)("blocks %s", (url, resourceType) => {
    expect(isRenderRequestAllowed({ url, resourceType, ...policy })).toBe(
      false,
    );
  });
});
