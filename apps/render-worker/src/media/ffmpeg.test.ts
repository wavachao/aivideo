import { describe, expect, it } from "vitest";

import { runMediaProcess } from "./ffmpeg.js";

describe("runMediaProcess", () => {
  it("uses no shell, bounds stderr, and returns typed exits", async () => {
    await expect(
      runMediaProcess("/bin/sh", ["-c", "printf private-output >&2; exit 7"], {
        stderrLimit: 7,
      }),
    ).rejects.toEqual(
      expect.objectContaining({
        code: "MEDIA_PROCESS_FAILED",
        exitCode: 7,
        stderr: "-output",
      }),
    );
  });

  it("forwards cancellation to the child process", async () => {
    const controller = new AbortController();
    const running = runMediaProcess("/bin/sh", ["-c", "sleep 30"], {
      signal: controller.signal,
    });
    controller.abort();
    await expect(running).rejects.toMatchObject({
      code: "MEDIA_PROCESS_CANCELLED",
    });
  });
});
