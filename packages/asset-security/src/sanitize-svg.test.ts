import {
  svgAttackFixtures,
  validLocalReferenceSvg,
} from "@scenesvg/test-fixtures";
import { describe, expect, it } from "vitest";

import { inspectSvg } from "./inspect-svg.js";
import { sanitizeSvg, SvgSecurityError } from "./sanitize-svg.js";

describe("sanitizeSvg", () => {
  it.each(svgAttackFixtures)("rejects $name", ({ markup, finding }) => {
    try {
      const result = sanitizeSvg(markup);
      expect(result.removed.map(({ code }) => code)).toContain(finding);
      expect(result.markup).not.toMatch(
        /<script|foreignObject|<iframe|\son[a-z]+=|https:\/\/attacker|data:|<x:/u,
      );
    } catch (error) {
      expect(error).toBeInstanceOf(SvgSecurityError);
      if (error instanceof SvgSecurityError) expect(error.code).toBe(finding);
    }
  });

  it("preserves valid local gradients, clips, and masks", () => {
    const first = sanitizeSvg(validLocalReferenceSvg);
    const second = sanitizeSvg(validLocalReferenceSvg);

    expect(first.removed).toEqual([]);
    expect(first.markup).toContain('id="user-content-gradient"');
    expect(first.markup).toContain('fill="url(#user-content-gradient)"');
    expect(first.markup).toContain('clip-path="url(#user-content-clip)"');
    expect(first.markup).toContain('mask="url(#user-content-mask)"');
    expect(first.sha256).toMatch(/^[a-f0-9]{64}$/u);
    expect(second).toEqual(first);
  });

  it("rejects an SVG larger than the raw upload limit", () => {
    expect(() =>
      sanitizeSvg(
        `<svg xmlns="http://www.w3.org/2000/svg"><text>${"x".repeat(2_097_153)}</text></svg>`,
      ),
    ).toThrow(expect.objectContaining({ code: "SVG_TOO_LARGE" }));
  });

  it("reports data, external references, unknown attributes, and xlink", () => {
    const findings =
      inspectSvg(`<svg xmlns="http://www.w3.org/2000/svg" bogus="1">
      <rect fill="data:image/png;base64,abc"/>
      <rect fill="url(https://attacker.invalid/x)"/>
      <linearGradient xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="#other"/>
    </svg>`);
    expect(findings.map(({ code }) => code)).toEqual(
      expect.arrayContaining([
        "DATA_URL",
        "EXTERNAL_REFERENCE",
        "UNKNOWN_ATTRIBUTE",
        "LINK_ATTRIBUTE",
      ]),
    );
  });

  it("rejects malformed roots, invalid XML, and excessive node counts", () => {
    expect(() => inspectSvg("<html/>")).toThrow(
      expect.objectContaining({ code: "SVG_MALFORMED" }),
    );
    expect(() => inspectSvg("<svg><")).toThrow(
      expect.objectContaining({ code: "SVG_MALFORMED" }),
    );
    expect(() =>
      inspectSvg(
        `<svg xmlns="http://www.w3.org/2000/svg">${"<rect/>".repeat(10_000)}</svg>`,
      ),
    ).toThrow(expect.objectContaining({ code: "TOO_MANY_NODES" }));
  }, 15_000);

  it("accepts short paths without optional path data", () => {
    expect(
      inspectSvg(
        '<svg xmlns="http://www.w3.org/2000/svg"><path/><path d="M0 0"/></svg>',
      ),
    ).toEqual([]);
  });
});
