import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

export const writeReleaseReport = async (
  name: string,
  details: Readonly<Record<string, unknown>>,
) => {
  const directory = resolve("test-results/release");
  await mkdir(directory, { recursive: true });
  await writeFile(
    resolve(directory, name),
    `${JSON.stringify({ status: "passed", ...details }, null, 2)}\n`,
  );
};
