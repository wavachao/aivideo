import { describe, expect, it, vi } from "vitest";

import { waitForAssets } from "./asset-barrier.js";

describe("waitForAssets", () => {
  it("waits for every controlled asset and rejects a missing one", async () => {
    const resolve = vi.fn((id: string) => Promise.resolve(id !== "missing"));
    await expect(waitForAssets(["a", "b"], resolve)).resolves.toBeUndefined();
    await expect(
      waitForAssets(["a", "missing"], resolve),
    ).rejects.toMatchObject({
      code: "RENDER_ASSET_MISSING",
      targetId: "missing",
    });
  });
});
