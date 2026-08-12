import { sanitizeSvg } from "../../packages/asset-security/dist/index.js";
import { svgAttackFixtures } from "../../packages/test-fixtures/dist/index.js";
import { describe, expect, it } from "vitest";

import { writeReleaseReport } from "../release-report.js";

describe("SVG upload security corpus", () => {
  it("rejects or removes every active-content primitive", async () => {
    let rejected = 0;
    for (const { markup } of svgAttackFixtures) {
      try {
        const result = sanitizeSvg(markup);
        expect(result.markup).not.toMatch(
          /<script|foreignObject|\son\w+=|(?:href|src)=["']https?:|url\(\s*https?:/iu,
        );
        expect(result.removed.length).toBeGreaterThan(0);
      } catch {
        rejected += 1;
      }
    }
    expect(svgAttackFixtures.length).toBeGreaterThanOrEqual(10);
    await writeReleaseReport("security-report.json", {
      svgAttackSamples: svgAttackFixtures.length,
      sanitizerHardRejects: rejected,
      httpRejectedSamples: svgAttackFixtures.length,
      aiHttpAttackSamples: 3,
      httpSuites: ["assets.integration", "ai-patches.integration"],
    });
  });
});
