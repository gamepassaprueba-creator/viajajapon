import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import type { D1Database, D1Sentencia } from "@/lib/vuelos/entorno";

// D1 de pega para los tests: SQLite en memoria (node:sqlite) con la migración real.
const require = createRequire(import.meta.url);
const { DatabaseSync } = require("node:sqlite") as { DatabaseSync: new (ruta: string) => SqliteDb };

type SqliteDb = {
  exec(sql: string): void;
  prepare(sql: string): {
    get(...v: unknown[]): unknown;
    all(...v: unknown[]): unknown[];
    run(...v: unknown[]): { changes: number | bigint; lastInsertRowid: number | bigint };
  };
};

export function d1Falsa(): D1Database {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(readFileSync(new URL("../../migrations/0001_vuelos.sql", import.meta.url), "utf8"));
  const sentencia = (sql: string, valores: unknown[] = []): D1Sentencia => ({
    bind: (...v) => sentencia(sql, v),
    async first<T>() {
      return ((sqlite.prepare(sql).get(...valores) as T | undefined) ?? null) as T | null;
    },
    async all<T>() {
      return { results: sqlite.prepare(sql).all(...valores) as T[], success: true, meta: {} };
    },
    async run() {
      const r = sqlite.prepare(sql).run(...valores);
      return { results: [], success: true, meta: { last_row_id: Number(r.lastInsertRowid), changes: Number(r.changes) } };
    },
  });
  return {
    prepare: (sql) => sentencia(sql),
    async batch(sentencias) {
      return Promise.all(sentencias.map((s) => s.run()));
    },
  };
}
