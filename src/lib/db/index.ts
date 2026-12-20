import "server-only";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite, type PgliteDatabase } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { migrate as migratePg } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import * as schema from "./schema";
import { semearLeiloeiros } from "./seed";

/**
 * Banco: Postgres quando DATABASE_URL existe (produção);
 * senão, PGlite (Postgres embutido) gravando em .data/ (uso local).
 */
function criar() {
  const pasta = path.join(process.cwd(), "drizzle");
  if (process.env.DATABASE_URL) {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const db = drizzlePg(pool, { schema });
    const pronto = migratePg(db, { migrationsFolder: pasta }).then(() => semearLeiloeiros(db));
    return { db, pronto };
  }
  const dir = process.env.PGLITE_DIR ?? path.join(process.cwd(), ".data", "pglite");
  mkdirSync(dir, { recursive: true });
  const client = new PGlite(dir);
  const db = drizzlePglite(client, { schema });
  const pronto = migratePglite(db, { migrationsFolder: pasta }).then(() => semearLeiloeiros(db));
  return { db, pronto };
}

type Inst = ReturnType<typeof criar>;
const g = globalThis as unknown as { __radarDb?: Inst };

/** Os dois drivers têm a mesma API de consulta; tipamos como um só. */
export type DB = PgliteDatabase<typeof schema>;

/** Retorna o banco já migrado. */
export async function getDb(): Promise<DB> {
  const inst = (g.__radarDb ??= criar());
  await inst.pronto;
  return inst.db as unknown as DB;
}

export { schema };
