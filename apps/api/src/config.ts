import { z } from "zod";

const ConfigSchema = z
  .object({
    HOST: z.string().min(1).default("127.0.0.1"),
    PORT: z.coerce.number().int().min(1).max(65_535).default(3001),
    DATABASE_URL: z.url(),
    OBJECT_STORE_ENDPOINT: z.url(),
  })
  .transform((value) => ({
    host: value.HOST,
    port: value.PORT,
    databaseUrl: value.DATABASE_URL,
    objectStoreEndpoint: value.OBJECT_STORE_ENDPOINT,
  }));

export type AppConfig = z.output<typeof ConfigSchema>;

export const loadConfig = (input: unknown): AppConfig =>
  ConfigSchema.parse(input);
