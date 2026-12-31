import type { DatabaseSync, SQLInputValue } from "node:sqlite";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { migrated } from "../migrations";

/** What Drizzle asks a database that is somewhere else. */
interface Asked {
  readonly sql: string;
  readonly params: readonly unknown[];
  readonly method: "run" | "all" | "values" | "get";
}

const answerFrom = (sqlite: DatabaseSync, { sql, params, method }: Asked) => {
  const statement = sqlite.prepare(sql);
  statement.setReturnArrays(true);
  const rows: unknown[] = statement.all(...(params as SQLInputValue[]));
  // Drizzle takes one row as it is, and nothing where there is none.
  return { rows: (method === "get" ? rows[0] : rows) as unknown[] };
};

/** The database of the app that runs the test, made by its own migrations. */
export function databaseInMemory<Tables extends Record<string, unknown>>() {
  const { sqlite } = migrated();
  return drizzle<Tables>(async (sql, params, method) =>
    answerFrom(sqlite, { sql, params, method }),
  );
}
