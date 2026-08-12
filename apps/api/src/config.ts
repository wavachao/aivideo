import { z } from "zod";

const secureProviderUrl = z.url().refine((value) => {
  const url = new URL(value);
  return (
    url.protocol === "https:" ||
    (url.protocol === "http:" &&
      ["127.0.0.1", "localhost"].includes(url.hostname))
  );
}, "Remote AI providers must use HTTPS.");

const requiredProviderField = (
  value: string | undefined,
  field: string,
): string => {
  if (value === undefined) throw new Error(`${field} is required.`);
  return value;
};

const ConfigSchema = z
  .object({
    HOST: z.string().min(1).default("127.0.0.1"),
    PORT: z.coerce.number().int().min(1).max(65_535).default(3001),
    DATABASE_URL: z.url(),
    OBJECT_STORE_ENDPOINT: z.url(),
    OBJECT_STORE_BUCKET: z.string().min(3).max(63).default("scenesvg-assets"),
    OBJECT_STORE_ACCESS_KEY: z.string().min(1),
    OBJECT_STORE_SECRET_KEY: z.string().min(8),
    AI_PROVIDER: z.enum(["fake", "openai-compatible"]).default("fake"),
    AI_BASE_URL: secureProviderUrl.optional(),
    AI_MODEL: z.string().min(1).max(200).optional(),
    AI_API_KEY: z.string().min(8).optional(),
    AI_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(1_000)
      .max(300_000)
      .default(60_000),
    AI_MAX_TOKENS: z.coerce
      .number()
      .int()
      .min(1_000)
      .max(384_000)
      .default(16_000),
  })
  .superRefine((value, context) => {
    if (value.AI_PROVIDER !== "openai-compatible") return;
    for (const field of ["AI_BASE_URL", "AI_MODEL", "AI_API_KEY"] as const) {
      if (value[field] === undefined)
        context.addIssue({
          code: "custom",
          message: `${field} is required for openai-compatible providers.`,
          path: [field],
        });
    }
  })
  .transform((value) => ({
    host: value.HOST,
    port: value.PORT,
    databaseUrl: value.DATABASE_URL,
    objectStoreEndpoint: value.OBJECT_STORE_ENDPOINT,
    objectStoreBucket: value.OBJECT_STORE_BUCKET,
    objectStoreAccessKey: value.OBJECT_STORE_ACCESS_KEY,
    objectStoreSecretKey: value.OBJECT_STORE_SECRET_KEY,
    ai:
      value.AI_PROVIDER === "fake"
        ? ({ provider: "fake" } as const)
        : ({
            provider: "openai-compatible",
            baseUrl: requiredProviderField(value.AI_BASE_URL, "AI_BASE_URL"),
            model: requiredProviderField(value.AI_MODEL, "AI_MODEL"),
            apiKey: requiredProviderField(value.AI_API_KEY, "AI_API_KEY"),
            timeoutMs: value.AI_TIMEOUT_MS,
            maxTokens: value.AI_MAX_TOKENS,
          } as const),
  }));

export type AppConfig = z.output<typeof ConfigSchema>;

export const loadConfig = (input: unknown): AppConfig =>
  ConfigSchema.parse(input);
