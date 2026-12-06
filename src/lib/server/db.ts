import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "./env";
import * as schema from "./schema";

export type Db = NodePgDatabase<typeof schema>;

declare global {
  // Kept on globalThis so dev hot reloads don't open a new pool each time.
  var __mmpDb: Db | undefined;
}

export function db(): Db {
  if (!globalThis.__mmpDb) {
    const pool = new Pool({ connectionString: env.databaseUrl, max: 10 });
    pool.on("error", (e) => console.error("[db] idle client error", e));
    globalThis.__mmpDb = drizzle(pool, { schema });
  }
  return globalThis.__mmpDb;
}
