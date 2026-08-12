import { mkdir, mkdtemp, readdir, rm, stat } from "node:fs/promises";
import { resolve } from "node:path";

const DIRECTORY_PREFIX = "scenesvg-";

const safeJobId = (jobId: string) => jobId.replaceAll(/[^a-zA-Z0-9_-]/g, "_");

export const createJobTempDirectory = async (
  root: string,
  jobId: string,
): Promise<string> => {
  await mkdir(root, { recursive: true });
  return mkdtemp(resolve(root, `${DIRECTORY_PREFIX}${safeJobId(jobId)}-`));
};

export const removeJobTempDirectory = async (path: string): Promise<void> => {
  const name = path.split("/").at(-1);
  if (!name?.startsWith(DIRECTORY_PREFIX))
    throw new Error("UNSAFE_TEMP_DIRECTORY");
  await rm(path, { recursive: true, force: true });
};

export const sweepOrphanedJobDirectories = async (
  root: string,
  maximumAgeMs: number,
  now = Date.now(),
): Promise<readonly string[]> => {
  await mkdir(root, { recursive: true });
  const entries = await readdir(root, { withFileTypes: true });
  const removed: string[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || !entry.name.startsWith(DIRECTORY_PREFIX))
      continue;
    const path = resolve(root, entry.name);
    const details = await stat(path);
    if (now - details.mtimeMs <= maximumAgeMs) continue;
    await rm(path, { recursive: true, force: true });
    removed.push(path);
  }
  return removed.sort();
};
