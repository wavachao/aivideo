import { spawn } from "node:child_process";

export type MediaProcessErrorCode =
  "MEDIA_PROCESS_FAILED" | "MEDIA_PROCESS_CANCELLED";

export class FfmpegError extends Error {
  constructor(
    readonly code: MediaProcessErrorCode,
    readonly exitCode: number | null,
    readonly stderr: string,
  ) {
    super(code);
    this.name = "FfmpegError";
  }
}

interface MediaProcessOptions {
  readonly signal?: AbortSignal;
  readonly stderrLimit?: number;
}

export const runMediaProcess = (
  command: string,
  arguments_: readonly string[],
  options: MediaProcessOptions = {},
): Promise<void> =>
  new Promise((resolve, reject) => {
    const stderrLimit = options.stderrLimit ?? 32_768;
    const child = spawn(command, arguments_, {
      shell: false,
      stdio: ["ignore", "ignore", "pipe"],
      detached: true,
    });
    let stderr = "";
    let cancelled = false;
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk: string) => {
      stderr = `${stderr}${chunk}`.slice(-stderrLimit);
    });
    const abort = () => {
      cancelled = true;
      if (child.pid !== undefined) process.kill(-child.pid, "SIGTERM");
    };
    options.signal?.addEventListener("abort", abort, { once: true });
    child.once("error", (error) => {
      reject(error);
    });
    child.once("close", (code) => {
      options.signal?.removeEventListener("abort", abort);
      if (cancelled)
        reject(new FfmpegError("MEDIA_PROCESS_CANCELLED", code, stderr));
      else if (code === 0) resolve();
      else reject(new FfmpegError("MEDIA_PROCESS_FAILED", code, stderr));
    });
  });
