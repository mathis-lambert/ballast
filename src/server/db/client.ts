import "server-only";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "../env";
import * as schema from "./schema";

export type Db = PostgresJsDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export type DbOrTx = Db | Tx;

const globalForDb = globalThis as unknown as { __ballastSql?: postgres.Sql; __ballastDb?: Db };

export function createDb(url: string, options: { max?: number } = {}): { db: Db; sql: postgres.Sql } {
  const sql = postgres(url, {
    max: options.max ?? 10,
    // Keep numeric/date as strings: exact decimals, civil dates without time-zone shifts.
    types: {
      date: { to: 1082, from: [1082], serialize: (v: string) => v, parse: (v: string) => v },
    },
    onnotice: () => {},
  });
  return { db: drizzle(sql, { schema }), sql };
}

/** Process-wide connection pool (reused across hot reloads in development). */
export function db(): Db {
  if (!globalForDb.__ballastDb) {
    const created = createDb(env().DATABASE_URL);
    globalForDb.__ballastSql = created.sql;
    globalForDb.__ballastDb = created.db;
  }
  return globalForDb.__ballastDb;
}

export { schema };
