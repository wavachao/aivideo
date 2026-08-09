import { createHash } from "node:crypto";

export interface RedactedAiText {
  readonly length: number;
  readonly sha256: string;
}

export const redactedAiText = (value: string): RedactedAiText => ({
  length: value.length,
  sha256: createHash("sha256").update(value).digest("hex"),
});
