import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { databaseSchema } from "./schema.js";

export interface DatabaseClient {
  readonly pool: Pool;
  readonly db: NodePgDatabase<typeof databaseSchema>;
  readonly close: () => Promise<void>;
}

export const createDatabaseClient = (
  connectionString: string,
): DatabaseClient => {
  const pool = new Pool({ connectionString, max: 10 });
  return {
    pool,
    db: drizzle(pool, { schema: databaseSchema }),
    close: async () => pool.end(),
  };
};
