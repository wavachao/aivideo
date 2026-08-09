import { SceneSvgValidationError } from "./errors.js";
import { parseProject, type Project } from "./project.js";

const readSchemaVersion = (input: unknown): unknown => {
  if (
    typeof input !== "object" ||
    input === null ||
    !("schemaVersion" in input)
  ) {
    return undefined;
  }
  return input.schemaVersion;
};

export const migrateProject = (input: unknown): Project => {
  const schemaVersion = readSchemaVersion(input);
  if (typeof schemaVersion === "number" && schemaVersion > 1) {
    throw new SceneSvgValidationError("SCHEMA_VERSION_UNSUPPORTED");
  }
  return parseProject(input);
};
