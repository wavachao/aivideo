import { z } from "zod";

const ConfigSchema = z
  .object({
    HOST: z.string().min(1).default("127.0.0.1"),
    PORT: z.coerce.number().int().min(1).max(65_535).default(3001),
    DATABASE_URL: z.url(),
    OBJECT_STORE_ENDPOINT: z.url(),
    OBJECT_STORE_BUCKET: z.string().min(3).max(63).default("scenesvg-assets"),
    OBJECT_STORE_ACCESS_KEY: z.string().min(1),
    OBJECT_STORE_SECRET_KEY: z.string().min(8),
  })
  .transform((value) => ({
    host: value.HOST,
    port: value.PORT,
    databaseUrl: value.DATABASE_URL,
    objectStoreEndpoint: value.OBJECT_STORE_ENDPOINT,
    objectStoreBucket: value.OBJECT_STORE_BUCKET,
    objectStoreAccessKey: value.OBJECT_STORE_ACCESS_KEY,
    objectStoreSecretKey: value.OBJECT_STORE_SECRET_KEY,
  }));

export type AppConfig = z.output<typeof ConfigSchema>;

export const loadConfig = (input: unknown): AppConfig =>
  ConfigSchema.parse(input);
