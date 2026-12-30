import type { SQLiteTable } from "drizzle-orm/sqlite-core";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { is } from "drizzle-orm";
import { getTableConfig, SQLiteTable as Table } from "drizzle-orm/sqlite-core";

/**
 * A database in memory, made by the migrations of an app that come before one
 * of them, or by all. `migrate` runs the rest, or those before another one.
 */
export function migrated(before = "\uFFFF", folder = "migrations") {
  const files = readdirSync(folder)
    .filter((name) => name.endsWith(".sql"))
    .sort();
  const sqlite = new DatabaseSync(":memory:");
  const run = (names: readonly string[]) => {
    for (const name of names) {
      // All or nothing, as D1 does it, which keeps its foreign keys on too.
      sqlite.exec("BEGIN");
      sqlite.exec(readFileSync(join(folder, name), "utf8"));
      sqlite.exec("COMMIT");
    }
  };
  run(files.filter((name) => name < before));
  return {
    sqlite,
    migrate: (until = "\uFFFF") =>
      run(files.filter((name) => name >= before && name < until)),
  };
}

/** Where the tables of the code are not those that the migrations make. */
export function faultsOfMigrations(
  schema: Record<string, unknown>,
  { sqlite }: Pick<ReturnType<typeof migrated>, "sqlite">,
): string[] {
  const rows = (query: string, name: string) => sqlite.prepare(query).all(name);
  return Object.values(schema)
    .filter((value): value is SQLiteTable => is(value, Table))
    .map((table) => getTableConfig(table))
    .flatMap(({ name, columns, indexes }) => {
      const required = new Map(
        rows(
          'SELECT name, "notnull" OR pk AS needed FROM pragma_table_info(?)',
          name,
        ).map(({ name: made, needed }) => [made, needed === 1]),
      );
      const indexed = new Set(
        rows("SELECT name FROM pragma_index_list(?)", name).map(
          ({ name: made }) => made,
        ),
      );
      return [
        ...columns
          .filter((column) => !required.has(column.name))
          .map((column) => `${name}.${column.name} is not made`),
        ...columns
          .filter(
            (column) =>
              required.has(column.name) &&
              required.get(column.name) !== (column.notNull || column.primary),
          )
          .map((column) => `${name}.${column.name} may be null in one of them`),
        ...indexes
          .filter((index) => !indexed.has(index.config.name))
          .map((index) => `${index.config.name} is not made`),
      ];
    });
}
