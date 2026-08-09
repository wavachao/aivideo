import { describe, expect, it } from "vitest";

import { durationAssessment } from "./story-duration.js";

describe("durationAssessment", () => {
  it.each([
    [300, 300, "on-target"],
    [400, 300, "over"],
    [200, 300, "under"],
  ] as const)("classifies %s frames against %s", (actual, target, status) => {
    expect(durationAssessment(actual, target).status).toBe(status);
  });
});
