import type { z } from "zod";

export type SceneSvgErrorCode =
  "SCHEMA_VERSION_UNSUPPORTED" | "VALIDATION_FAILED";

export interface ValidationIssue {
  readonly code: string;
  readonly path: readonly PropertyKey[];
}

const DEFAULT_MESSAGES: Readonly<Record<SceneSvgErrorCode, string>> = {
  SCHEMA_VERSION_UNSUPPORTED: "The project schema version is not supported.",
  VALIDATION_FAILED: "The supplied data does not match the SceneSVG contract.",
};

export class SceneSvgValidationError extends Error {
  readonly code: SceneSvgErrorCode;
  readonly issues: readonly ValidationIssue[];

  constructor(
    code: SceneSvgErrorCode,
    issues: readonly ValidationIssue[] = [],
  ) {
    super(`[${code}] ${DEFAULT_MESSAGES[code]}`);
    this.name = "SceneSvgValidationError";
    this.code = code;
    this.issues = issues;
  }
}

export const validationIssuesFromZod = (
  error: z.ZodError,
): readonly ValidationIssue[] =>
  error.issues.map((issue) => ({
    code: issue.code,
    path: issue.path,
  }));
