import type { AnyD1Database } from "drizzle-orm/d1";
import type { Db } from "../database";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { getPlatformProxy } from "wrangler";
import { openD1 } from "../cloudflare";
import { openMemory } from "./memory";

/** What the tests keep: words, no two the same. */
export const words = sqliteTable("word", {
  id: integer("id").primaryKey(),
  text: text("text").notNull().unique(),
  note: text("note"),
});

const table = sql`create table if not exists word
  (id integer primary key, text text not null unique, note text)`;

/** A database with the table, and nothing in it. */
export interface Opened {
  readonly db: Db;
  readonly dispose: () => Promise<void>;
}

const withTable = async (opened: Opened): Promise<Opened> => {
  await opened.db.run(table);
  return opened;
};

const memory = () =>
  withTable({
    db: openMemory(new DatabaseSync(":memory:")),
    dispose: () => Promise.resolve(),
  });

/** D1 as Cloudflare runs it, on this computer. */
const d1 = async () => {
  const { env, dispose } = await getPlatformProxy<{ DB: AnyD1Database }>({
    configPath: fileURLToPath(new URL("wrangler.jsonc", import.meta.url)),
    persist: false,
  });
  return withTable({ db: openD1(env.DB), dispose });
};

/** Each database that an app may have. The same laws hold for all. */
export const databases = { memory, d1 };
