import type { AnyD1Database } from "drizzle-orm/d1";
import type { Db, Writes } from "./database";
import { drizzle } from "drizzle-orm/d1";
import { SQLiteAsyncDialect } from "drizzle-orm/sqlite-core";

const dialect = new SQLiteAsyncDialect();

const writeAllTo =
  (binding: AnyD1Database) =>
  (writes: Writes): Promise<unknown> =>
    binding.batch(
      writes.map((write) => {
        const { sql, params } = dialect.sqlToQuery(write.getSQL());
        return binding.prepare(sql).bind(...params);
      }),
    );

/** A database of Cloudflare D1, by its binding. */
export const openD1 = (binding: AnyD1Database): Db =>
  Object.assign(drizzle(binding), { writeAll: writeAllTo(binding) });
