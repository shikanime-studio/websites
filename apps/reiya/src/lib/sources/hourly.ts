import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";
import { SQLiteAsyncDialect } from "drizzle-orm/sqlite-core";
import { Effect, Layer } from "effect";
import { FetchHttpClient } from "effect/http";
import { decided } from "../decided";
import { feedPolicy } from "../policy";
import { telemetry } from "../telemetry";
import { all } from "./all";
import { Database, feed } from "./feed";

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
export const feedAll = Effect.flatMap(decided(feedPolicy), (policy) =>
  Effect.forEach(
    all(policy),
    (source) =>
      feed(source, policy).pipe(
        Effect.catchCause((cause) =>
          Effect.logError("Could not read a source:", source.id, cause),
        ),
      ),
    { discard: true },
  ),
).pipe(
  Effect.provide(Layer.mergeAll(database, FetchHttpClient.layer, telemetry)),
);
