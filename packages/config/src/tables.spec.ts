import type { SQLiteColumnBuilderBase } from "drizzle-orm/sqlite-core";
import {
  index,
  integer,
  real,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { faultsOfSchema } from "./tables";

/** Words with a meaning in the rules, some of them once an "s" follows. */
const known = ["since", "new", "serie", "setting"];

/** A word that nothing here has an opinion on: no "s" at its end. */
const word = fc
  .stringMatching(/^[a-z]{2,8}[a-rt-z]$/)
  .filter((made) => !known.includes(made));

const name = fc
  .array(word, { minLength: 1, maxLength: 3 })
  .map((words) => ["thing", ...words].join("_"));

const users = sqliteTable("user", { id: text("id").primaryKey() });

const onUser = () => text().references(() => users.id, { onDelete: "cascade" });

const faultsOf = (
  table: string,
  columns: Record<string, SQLiteColumnBuilderBase>,
) => faultsOfSchema({ table: sqliteTable(table, columns), other: "a value" });

/** Columns as they should be, by the end of their name. */
const right: Record<string, () => SQLiteColumnBuilderBase> = {
  _at: () => integer({ mode: "timestamp" }),
  _since: () => integer({ mode: "timestamp" }),
  _by: onUser,
  _on: () => text(),
  _lat: () => real(),
  _count: () => integer().default(0),
  _links: () => text({ mode: "json" }).$type<string[]>().default([]),
  _state: () => text({ enum: ["hidden", "findable"] }),
};

/** Columns as they should not be, each with one fault. */
const wrong: Record<string, () => SQLiteColumnBuilderBase> = {
  _open: () => integer({ mode: "boolean" }),
  _seen: () => integer({ mode: "timestamp" }),
  _at: () => integer({ mode: "timestamp_ms" }),
  _since: () => text(),
  _note: () => text().default(""),
  _links: () => text().default("[]"),
  _by: () => text(),
  _key: () => integer().primaryKey(),
  _parent_id: () => text().references(() => users.id),
  _local: () => text(),
};

it("finds nothing in tables that keep to the rules", async () => {
  await fc.assert(
    fc.property(
      name,
      fc.uniqueArray(fc.tuple(name, fc.constantFrom(...Object.keys(right))), {
        selector: ([made, end]) => made + end,
      }),
      (table, columns) => {
        const made = columns.map(([start, end]) => [
          start + end,
          right[end]!(),
        ]);
        expect(
          faultsOf(table, {
            id: text().primaryKey(),
            user_id: onUser(),
            ...Object.fromEntries(made),
          }),
        ).toEqual([]);
      },
    ),
  );
});

it("names the one column that does not", async () => {
  await fc.assert(
    fc.property(
      name,
      name,
      fc.constantFrom(...Object.keys(wrong)),
      (table, start, end) => {
        const faults = faultsOf(table, {
          user_id: onUser(),
          [start + end]: wrong[end]!(),
        });
        expect(faults).toHaveLength(1);
        expect(faults[0]).toContain(`${table}.${start}${end} `);
      },
    ),
  );
});

it("wants no column that asks yes or no, whatever it holds", async () => {
  await fc.assert(
    fc.property(
      name,
      word,
      fc.constantFrom("is", "has", "can", "should"),
      fc.constantFrom(...Object.values(right)),
      (table, about, asks, column) => {
        const asked = `${asks}_${about}`;
        expect(faultsOf(table, { [asked]: column() })).toContainEqual(
          expect.stringContaining(`${table}.${asked} asks`),
        );
      },
    ),
  );
});

it("wants the timezone beside a time on the clock of a place", async () => {
  await fc.assert(
    fc.property(name, name, (table, start) => {
      expect(
        faultsOf(table, { [`${start}_local`]: text(), timezone: text() }),
      ).toEqual([]);
    }),
  );
});

it("wants a table named after one row", async () => {
  await fc.assert(
    fc.property(name, (table) => {
      expect(faultsOf(`${table}s`, { id: text() })).toHaveLength(1);
      expect(faultsOf(`${table}_settings`, { id: text() })).toEqual([]);
      expect(faultsOf(table.toUpperCase(), { id: text() })).toHaveLength(1);
    }),
  );
});

it("wants an index named after its table", async () => {
  await fc.assert(
    fc.property(name, word, (table, what) => {
      const faults = (named: string) =>
        faultsOfSchema({
          table: sqliteTable(table, { id: text() }, (own) => [
            index(named).on(own.id),
          ]),
        });
      expect(faults(`${table}_${what}`)).toEqual([]);
      expect(faults(`${table}_${what}_idx`)).toHaveLength(1);
      expect(faults(what)).toHaveLength(1);
    }),
  );
});

it("leaves the tables of Better Auth as they are", async () => {
  await fc.assert(
    fc.property(
      fc.constantFrom("user", "session", "account", "oauth_client"),
      (table) => {
        expect(
          faultsOf(table, { is_banned: integer({ mode: "boolean" }) }),
        ).toEqual([]);
      },
    ),
  );
});
