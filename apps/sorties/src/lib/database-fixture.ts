import type * as schema from "../schema";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { drizzle } from "drizzle-orm/sqlite-proxy";

const migrations = readdirSync("migrations")
  .filter((name) => name.endsWith(".sql"))
  .sort()
  .map((name) => readFileSync(`migrations/${name}`, "utf8"));

/** The database of the app, made by its own migrations. */
export function openDatabase() {
  const sqlite = new DatabaseSync(":memory:");
  for (const migration of migrations) sqlite.exec(migration);
  return drizzle<schema.Schema>((sql, params, method) => {
    const statement = sqlite.prepare(sql);
    statement.setReturnArrays(true);
    const rows = statement.all(...(params as string[])) as unknown as unknown[];
    return Promise.resolve({
      rows: (method === "get" ? rows[0] : rows) as unknown[],
    });
  });
}
