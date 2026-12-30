import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";
import { SQLiteAsyncDialect } from "drizzle-orm/sqlite-core";
import { Effect, Layer } from "effect";
import { FetchHttpClient } from "effect/http";
import { telemetry } from "../telemetry";
import { all } from "./all";
import { Database, feed } from "./feed";

/**
 * How many pages of a source are read in an hour. A page writes some 1,500 rows,
 * and all our apps share the 100,000 a day of a free account. All of Wikidata's
 * series and characters take about a week the first time.
 */
const PAGES_AN_HOUR = 1;

const dialect = new SQLiteAsyncDialect();

const database = Layer.sync(Database, () => ({
  tables: drizzle(env.DB),
  // Drizzle's own batch can't take SQL that was written out.
  writeAll: (writes) =>
    env.DB.batch(
      writes.map((write) => {
        const { sql, params } = dialect.sqlToQuery(write.getSQL());
        return env.DB.prepare(sql).bind(...params);
      }),
    ),
}));

/**
 * Reads a bit of every source. One that fails is written down in `source_run`,
 * and the others go on.
 */
export const feedAll = Effect.forEach(
  all,
  (source) =>
    feed(source, PAGES_AN_HOUR).pipe(
      Effect.catchCause((cause) =>
        Effect.logError("Could not read a source:", source.id, cause),
      ),
    ),
  { discard: true },
).pipe(
  Effect.provide(Layer.mergeAll(database, FetchHttpClient.layer, telemetry)),
);
