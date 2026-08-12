import { describe, expect, it } from "vitest";

import { safeDownloadName } from "./download-artifact.js";

describe("safeDownloadName", () => {
  it("accepts only a server-provided basename with a supported extension", () => {
    expect(safeDownloadName("project-frame-1.png")).toBe("project-frame-1.png");
    expect(() => safeDownloadName("../../secret.png")).toThrow(
      "UNSAFE_DOWNLOAD_FILENAME",
    );
    expect(() => safeDownloadName("payload.html")).toThrow(
      "UNSAFE_DOWNLOAD_FILENAME",
    );
  });
});
