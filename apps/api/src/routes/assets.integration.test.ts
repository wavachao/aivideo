import {
  svgAttackFixtures,
  validLocalReferenceSvg,
} from "@scenesvg/test-fixtures";
import { afterEach, describe, expect, it } from "vitest";

import { buildApp } from "../app.js";
import { AssetService } from "../assets/asset-service.js";
import { InMemoryAssetStore } from "../assets/asset-store.js";

const apps: ReturnType<typeof buildApp>[] = [];

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

const multipartBody = (fileName: string, mediaType: string, value: string) => {
  const boundary = "scenesvg-test-boundary";
  return {
    body: Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${fileName}"\r\nContent-Type: ${mediaType}\r\n\r\n${value}\r\n--${boundary}--\r\n`,
    ),
    headers: { "content-type": `multipart/form-data; boundary=${boundary}` },
  };
};

const testApp = async () => {
  const store = new InMemoryAssetStore();
  const app = buildApp({
    health: {
      database: () => Promise.resolve(),
      objectStore: () => Promise.resolve(),
    },
    assets: new AssetService(store),
  });
  await app.ready();
  apps.push(app);
  return { app, store };
};

describe("asset routes", () => {
  it("accepts a valid multipart SVG upload", async () => {
    const { app } = await testApp();
    const payload = multipartBody(
      "safe.svg",
      "image/svg+xml",
      validLocalReferenceSvg,
    );
    const response = await app.inject({
      method: "POST",
      url: "/v1/assets",
      headers: { ...payload.headers, "x-workspace-id": "workspace-a" },
      payload: payload.body,
    });

    expect(response.statusCode).toBe(201);
    expect(response.body).toContain("asset_");
  });

  it.each(svgAttackFixtures)(
    "rejects the $name corpus sample before it reaches the render store",
    async ({ name, markup, finding }) => {
      const { app, store } = await testApp();
      const payload = multipartBody(`${name}.svg`, "image/svg+xml", markup);
      const response = await app.inject({
        method: "POST",
        url: "/v1/assets",
        headers: { ...payload.headers, "x-workspace-id": "workspace-a" },
        payload: payload.body,
      });

      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({
        error: { code: "ASSET_REJECTED", details: { finding } },
      });
      expect(response.body).not.toContain(markup);
      expect(store.keys().some((key) => key.startsWith("render/"))).toBe(false);
      expect(store.keys().some((key) => key.startsWith("quarantine/"))).toBe(
        true,
      );
    },
  );

  it("returns a redacted rejection for hostile SVG", async () => {
    const { app } = await testApp();
    const payload = multipartBody(
      "attack.svg",
      "image/svg+xml",
      '<svg xmlns="http://www.w3.org/2000/svg"><script>sensitive()</script></svg>',
    );
    const response = await app.inject({
      method: "POST",
      url: "/v1/assets",
      headers: { ...payload.headers, "x-workspace-id": "workspace-a" },
      payload: payload.body,
    });

    expect(response.statusCode).toBe(400);
    expect(response.body).toContain("ASSET_REJECTED");
    expect(response.body).not.toContain("sensitive()");
  });
});
