import pg from "pg";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
const { Pool } = pg;
export const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 5,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
      ssl:
        process.env.DATABASE_SSL === "true"
          ? { rejectUnauthorized: true }
          : false,
    })
  : null;
const dataDir = process.env.DATA_DIR ?? "./data";
mkdirSync(dataDir, { recursive: true });
const sqlite = pool ? null : new DatabaseSync(path.join(dataDir, "zubaan.db"));
export async function query<T = Record<string, any>>(
  sql: string,
  params: unknown[] = [],
): Promise<{ rows: T[]; rowCount: number }> {
  if (pool) {
    const r = await pool.query(sql, params);
    return { rows: r.rows, rowCount: r.rowCount ?? 0 };
  }
  const bound: unknown[] = [];
  const normal = sql
    .replace(/\$(\d+)/g, (_match, n) => {
      bound.push(params[Number(n) - 1]);
      return "?";
    })
    .replace(/\bILIKE\b/g, "LIKE");
  const statement = sqlite!.prepare(normal);
  if (/^\s*(SELECT|WITH)\b/i.test(sql) || /\bRETURNING\b/i.test(sql)) {
    const rows = statement.all(...(bound as any[])) as T[];
    return { rows, rowCount: rows.length };
  }
  const result = statement.run(...(bound as any[]));
  return { rows: [], rowCount: Number(result.changes) };
}
export async function initializeDatabase() {
  const sql = readFileSync(path.resolve("server/schema.sql"), "utf8");
  if (pool) await pool.query(sql);
  else
    sqlite!.exec(
      sql
        .replace(/JSONB/g, "TEXT")
        .replace(/TIMESTAMPTZ/g, "TEXT")
        .replace(/BYTEA/g, "BLOB"),
    );
}
export const parseJson = <T>(value: T | string): T =>
  typeof value === "string" ? JSON.parse(value) : value;
