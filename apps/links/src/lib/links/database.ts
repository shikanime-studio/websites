import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import type { Schema } from "../../schema";
import { Context, Effect } from "effect";

/** D1 in the Worker, and SQLite in memory in the tests. */
export type Db = BaseSQLiteDatabase<"async", unknown, Schema>;

export class Database extends Context.Service<Database, Db>()(
  "@shikanime-studio/links/Database",
) {}

/** Asks the database. When it fails, that is a mistake of ours. */
export const query = <A>(ask: (db: Db) => PromiseLike<A>) =>
  Effect.flatMap(Database, (db) => Effect.promise(async () => ask(db)));
