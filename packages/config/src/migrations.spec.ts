import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { faultsOfMigrations, migrated } from "./migrations";

/** Migrations that make one column each, in a folder of their own. */
function folderOf(columns: readonly string[]) {
  const folder = mkdtempSync(join(tmpdir(), "migrations-"));
  writeFileSync(
    join(folder, "0000.sql"),
    "CREATE TABLE thing (id text PRIMARY KEY NOT NULL);",
  );
  for (const [at, column] of columns.entries()) {
    writeFileSync(
      join(folder, `${String(at + 1).padStart(4, "0")}.sql`),
      `ALTER TABLE thing ADD ${column} integer;`,
    );
  }
  return folder;
}

const columns = fc
  .uniqueArray(fc.stringMatching(/^[a-z]{3,8}$/), { maxLength: 6 })
  .map((names) => names.map((name) => `of_${name}`));

const thing = (names: readonly string[]) => ({
  things: sqliteTable("thing", {
    id: text("id").primaryKey(),
    ...Object.fromEntries(names.map((name) => [name, integer(name)])),
  }),
});

it("tells what no migration made yet, and nothing once all ran", async () => {
  await fc.assert(
    fc.property(columns, fc.nat(6), (names, ran) => {
      const folder = folderOf(names);
      const at = Math.min(ran, names.length);
      const database = migrated(String(at + 1).padStart(4, "0"), folder);
      expect(faultsOfMigrations(thing(names), database)).toEqual(
        names.slice(at).map((name) => `thing.${name} is not made`),
      );
      database.migrate();
      expect(faultsOfMigrations(thing(names), database)).toEqual([]);
    }),
    { numRuns: 30 },
  );
});

it("tells an index that is missing, and a column that can't be null", () => {
  const database = migrated(undefined, folderOf(["size"]));
  const table = sqliteTable(
    "thing",
    { id: text("id").primaryKey(), size: integer("size").notNull() },
    (own) => [index("thing_size").on(own.size)],
  );
  expect(faultsOfMigrations({ table }, database)).toEqual([
    "thing.size may be null in one of them",
    "thing_size is not made",
  ]);
});
