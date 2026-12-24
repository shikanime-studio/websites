import { DatabaseSync } from "node:sqlite";
import { QueryBuilder, sqliteTable, text } from "drizzle-orm/sqlite-core";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ofTransfer } from "./transfer-id";

const table = sqliteTable("transfer", { id: text("id").primaryKey() });

// Few characters, so that ids start alike, and those that mean something in a
// pattern, in a path, or next to "/" in the alphabet.
const id = fc.string({
  unit: fc.constantFrom("a", "A", "%", "_", "/", "0", ".", "\\", "é", "😀"),
  maxLength: 4,
});

describe("ofTransfer", () => {
  it("finds the file and those under it, whatever the id says", async () => {
    const db = new DatabaseSync(":memory:");
    db.exec("create table transfer (id text primary key)");
    const insert = db.prepare("insert into transfer values (?)");
    await fc.assert(
      fc.property(fc.uniqueArray(id, { minLength: 1 }), id, (ids, wanted) => {
        db.exec("delete from transfer");
        for (const one of ids) insert.run(one);
        const { sql, params } = new QueryBuilder()
          .select()
          .from(table)
          .where(ofTransfer(table.id, wanted))
          .toSQL();
        const found = db.prepare(sql).all(...(params as string[]));
        const expected = ids.filter(
          (one) => one === wanted || one.startsWith(`${wanted}/`),
        );
        expect(new Set(found.map(({ id: one }) => one))).toEqual(
          new Set(expected),
        );
      }),
      { numRuns: 500 },
    );
    db.close();
  });
});
