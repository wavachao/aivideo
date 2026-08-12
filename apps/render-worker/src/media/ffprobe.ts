import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execute = promisify(execFile);

export const ffprobe = async (path: string): Promise<unknown> => {
  const { stdout } = await execute("ffprobe", [
    "-v",
    "error",
    "-show_streams",
    "-show_format",
    "-of",
    "json",
    path,
  ]);
  return JSON.parse(stdout) as unknown;
};
