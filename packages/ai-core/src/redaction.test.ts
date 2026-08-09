import { describe, expect, it } from "vitest";

import { redactedAiText } from "./index.js";

describe("redactedAiText", () => {
  it("returns only length and a stable SHA-256 digest", () => {
    const secret = "private launch script with 2027 revenue";
    const redacted = redactedAiText(secret);

    expect(redacted).toEqual(redactedAiText(secret));
    expect(redacted).toMatchObject({ length: secret.length });
    expect(redacted.sha256).toMatch(/^[a-f0-9]{64}$/u);
    expect(JSON.stringify(redacted)).not.toContain(secret);
  });
});
