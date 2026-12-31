import type { DatabaseSync, SQLOutputValue } from "node:sqlite";
import type { Tables } from "./database";
import * as schema from "../../src/schema";

/** What is written down, in an order where each finds what it points at. */
const tables = [
  "category",
  "event",
  "user",
  "maker",
  "series",
  "character",
  "item",
  "user_maker",
  "user_series",
  "user_character",
  "item_series",
  "source",
  "source_entry",
  "character_series",
];

const written = (value: SQLOutputValue) => {
  if (value === null) return "NULL";
  if (typeof value === "string") return `'${value.replaceAll("'", "''")}'`;
  return String(value);
};

const insertOf = (table: string, row: Record<string, SQLOutputValue>) => {
  const columns = Object.keys(row).join(", ");
  const values = Object.values(row).map(written).join(", ");
  return `INSERT OR IGNORE INTO ${table} (${columns}) VALUES (${values});`;
};

const section = (table: string, statements: readonly string[]) =>
  statements.length === 0
    ? ""
    : `\n-- Data for ${table}\n${statements.join("\n")}\n`;

const sectionOf = (sqlite: DatabaseSync, table: string) => {
  const rows = sqlite.prepare(`SELECT * FROM ${table}`).all();
  return section(
    table,
    rows.map((row) => insertOf(table, row)),
  );
};

/**
 * A convention that is already there keeps its own id, so its makers find it
 * by its slug, which is the same everywhere.
 */
async function makersOfEvents(db: Tables) {
  const events = await db.select().from(schema.events);
  const slugs = new Map(events.map(({ id, slug }) => [id, slug]));
  const makers = await db.select().from(schema.eventMakers);
  return makers.map(
    ({ eventId, makerId }) =>
      `INSERT OR IGNORE INTO event_maker (event_id, maker_id) SELECT id, '${makerId}' FROM event WHERE slug = '${slugs.get(eventId) ?? ""}';`,
  );
}

/** All that is in the database, as statements that put it in another. */
export async function statementsOf(sqlite: DatabaseSync, db: Tables) {
  return [
    "-- Generated seed data\n",
    ...tables.map((table) => sectionOf(sqlite, table)),
    section("event_maker", await makersOfEvents(db)),
  ].join("");
}
