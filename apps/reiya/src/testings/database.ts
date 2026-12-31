import type { SQLWrapper } from "drizzle-orm";
import type { SQLInputValue } from "node:sqlite";
import { migrated } from "@shikanime-studio/config/migrations";
import { SQLiteAsyncDialect } from "drizzle-orm/sqlite-core";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { Layer } from "effect";
import { Database } from "../lib/sources/feed";

interface Asked {
  readonly sql: string;
  readonly params: readonly unknown[];
}

const isInput = (value: unknown): value is SQLInputValue =>
  value === null || ["string", "number", "bigint"].includes(typeof value);

/** Reiya's database in memory, with everything that the migrations make. */
export function databaseInMemory() {
  const { sqlite } = migrated();
  sqlite.exec("PRAGMA foreign_keys = ON");
  const answer = ({ sql, params }: Asked) => {
    const statement = sqlite.prepare(sql);
    statement.setReturnArrays(true);
    return { rows: statement.all(...params.filter(isInput)) };
  };
  const tables = drizzle(async (sql, params) => answer({ sql, params }));
  const dialect = new SQLiteAsyncDialect();
  /** As D1 does it: all of it, or none. */
  const writeAll = async (writes: readonly SQLWrapper[]) => {
    sqlite.exec("BEGIN");
    try {
      for (const write of writes) answer(dialect.sqlToQuery(write.getSQL()));
      sqlite.exec("COMMIT");
    } catch (cause) {
      sqlite.exec("ROLLBACK");
      throw cause;
    }
  };
  const layer = Layer.succeed(Database, { tables, writeAll });
  const all = (query: string) =>
    sqlite
      .prepare(query)
      .all()
      .map((row) => ({ ...row }));
  return { sqlite, tables, layer, all };
}
