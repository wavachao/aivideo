export interface WorkerConfig {
  readonly databaseUrl: string;
  readonly tempRoot: string;
  readonly concurrency: number;
  readonly orphanAgeMs: number;
}

const integer = (
  value: string | undefined,
  fallback: number,
  minimum: number,
  maximum: number,
) => {
  const parsed = Number(value ?? fallback);
  if (!Number.isInteger(parsed) || parsed < minimum || parsed > maximum)
    throw new Error("WORKER_CONFIG_INVALID");
  return parsed;
};

export const parseWorkerConfig = (
  environment: Readonly<Record<string, string | undefined>>,
): WorkerConfig => {
  const databaseUrl = environment["DATABASE_URL"];
  const tempRoot = environment["RENDER_TEMP_ROOT"];
  if (databaseUrl === undefined || tempRoot === undefined)
    throw new Error("WORKER_CONFIG_INVALID");
  return {
    databaseUrl,
    tempRoot,
    concurrency: integer(environment["RENDER_CONCURRENCY"], 1, 1, 8),
    orphanAgeMs: integer(
      environment["RENDER_ORPHAN_AGE_MS"],
      3_600_000,
      60_000,
      86_400_000,
    ),
  };
};
