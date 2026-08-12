import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

export interface CapturePage {
  setViewportSize(size: {
    readonly width: number;
    readonly height: number;
  }): Promise<unknown>;
  goto(
    url: string,
    options: {
      readonly waitUntil: "domcontentloaded";
      readonly timeout: number;
    },
  ): Promise<unknown>;
  waitForFunction(
    predicate: () => boolean,
    argument: undefined,
    options: { readonly timeout: number },
  ): Promise<unknown>;
  screenshot(options: {
    readonly path: string;
    readonly type: "png";
    readonly animations: "disabled";
  }): Promise<unknown>;
}

interface CaptureFrameInput {
  readonly page: CapturePage;
  readonly url: string;
  readonly path: string;
  readonly width: number;
  readonly height: number;
  readonly timeoutMs: number;
}

export const captureFrame = async (input: CaptureFrameInput) => {
  await input.page.setViewportSize({
    width: input.width,
    height: input.height,
  });
  await input.page.goto(input.url, {
    waitUntil: "domcontentloaded",
    timeout: input.timeoutMs,
  });
  await input.page.waitForFunction(
    () => window.__SCENESVG_FRAME_READY__ === true,
    undefined,
    { timeout: input.timeoutMs },
  );
  await input.page.screenshot({
    path: input.path,
    type: "png",
    animations: "disabled",
  });
  const bytes = await readFile(input.path);
  return {
    path: input.path,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    width: input.width,
    height: input.height,
  };
};

declare global {
  interface Window {
    __SCENESVG_FRAME_READY__?: boolean;
  }
}
