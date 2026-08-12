import { createServer, type Server } from "node:http";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { captureFrame } from "./capture-frame.js";
import { launchRenderBrowser } from "./render-browser.js";

const listen = (server: Server): Promise<number> =>
  new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (typeof address === "object" && address !== null)
        resolve(address.port);
      else reject(new Error("TEST_SERVER_ADDRESS_MISSING"));
    });
  });

const close = (server: Server): Promise<void> =>
  new Promise((resolve, reject) => {
    server.close((error) => {
      if (error === undefined) resolve();
      else reject(error);
    });
  });

let renderServer: Server;
let unapprovedServer: Server;
let renderOrigin: string;
let unapprovedOrigin: string;
let unapprovedRequests = 0;
const artifactDirectory = resolve(
  process.cwd(),
  "../../test-results/render/task20",
);

beforeAll(async () => {
  unapprovedServer = createServer((_request, response) => {
    unapprovedRequests += 1;
    response.writeHead(200, { "content-type": "image/png" });
    response.end("not-an-image");
  });
  unapprovedOrigin = `http://127.0.0.1:${String(await listen(unapprovedServer))}`;
  renderServer = createServer((_request, response) => {
    response.writeHead(200, {
      "content-type": "text/html; charset=utf-8",
      "content-security-policy":
        "default-src 'self'; script-src 'unsafe-inline'; img-src *",
    });
    response.end(
      `<!doctype html><html><body style="margin:0"><svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#123456"/></svg><img src="${unapprovedOrigin}/track"><script>requestAnimationFrame(() => { window.__SCENESVG_FRAME_READY__ = true; });</script></body></html>`,
    );
  });
  renderOrigin = `http://127.0.0.1:${String(await listen(renderServer))}`;
  await rm(artifactDirectory, { recursive: true, force: true });
  await mkdir(artifactDirectory, { recursive: true });
  await writeFile(
    join(artifactDirectory, "test-project.json"),
    JSON.stringify({
      id: "synthetic-capture-project",
      frames: [0, 45, 89],
      ratios: ["9:16", "16:9", "1:1"],
    }),
  );
});

afterAll(async () => {
  await Promise.all([close(renderServer), close(unapprovedServer)]);
});

describe("captureFrame integration", () => {
  it.each([
    [1080, 1920, 0, "portrait-first"],
    [1080, 1920, 45, "portrait-middle"],
    [1080, 1920, 89, "portrait-last"],
    [1920, 1080, 45, "landscape-middle"],
    [1080, 1080, 45, "square-middle"],
  ] as const)(
    "captures exact %sx%s frame %s with no public egress",
    async (width, height, frame, name) => {
      const runtime = await launchRenderBrowser({
        renderOrigin,
        assetOrigin: renderOrigin,
      });
      const path = join(artifactDirectory, `${name}.png`);
      try {
        await captureFrame({
          page: runtime.page,
          url: `${renderOrigin}/frame?frame=${String(frame)}`,
          path,
          width,
          height,
          timeoutMs: 10_000,
        });
      } finally {
        await runtime.close();
      }
      const bytes = await readFile(path);
      expect(bytes.readUInt32BE(16)).toBe(width);
      expect(bytes.readUInt32BE(20)).toBe(height);
      expect(unapprovedRequests).toBe(0);
    },
    30_000,
  );
});
