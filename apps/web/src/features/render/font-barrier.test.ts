import { describe, expect, it, vi } from "vitest";

import { waitForFonts } from "./font-barrier.js";

describe("waitForFonts", () => {
  it("waits for delayed fonts and rejects an unavailable family", async () => {
    let available = false;
    const delayed = {
      load: vi.fn(async () => {
        await Promise.resolve();
        available = true;
        return [{}];
      }),
      check: vi.fn(() => available),
      ready: Promise.resolve(),
    };
    await expect(waitForFonts(["Inter"], delayed)).resolves.toBeUndefined();
    expect(delayed.load).toHaveBeenCalledWith('16px "Inter"');

    await expect(
      waitForFonts(["Missing"], {
        load: () => Promise.resolve([]),
        check: () => false,
        ready: Promise.resolve(),
      }),
    ).rejects.toMatchObject({ code: "RENDER_FONT_MISSING" });
  });
});
