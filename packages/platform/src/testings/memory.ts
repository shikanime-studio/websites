import type { DatabaseSync, SQLInputValue } from "node:sqlite";
import type { AnyTables, Db, Writes } from "../database";
import { SQLiteAsyncDialect } from "drizzle-orm/sqlite-core";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { Result } from "effect";
import { MostValues } from "../database";

/** What Drizzle asks a database that is somewhere else. */
interface Asked {
  readonly sql: string;
  readonly params: SQLInputValue[];
  readonly method: "run" | "all" | "values" | "get";
}

interface Answer {
  rows: unknown[];
}

const transaction = /^\s*(begin|commit|rollback|savepoint|release)\b/iu;

/** What D1 refuses, although SQLite takes it. */
const refusalOf = ({ sql, params }: Asked): string | null => {
  if (params.length > MostValues) return "too many SQL variables";
  return transaction.test(sql) ? "use batch in place of a transaction" : null;
};

const answerFrom = (sqlite: DatabaseSync, asked: Asked): Answer => {
  const statement = sqlite.prepare(asked.sql);
  statement.setReturnArrays(true);
  const rows: unknown[] = statement.all(...asked.params);
  // Drizzle takes one row as it is, and nothing where there is none.
  return { rows: (asked.method === "get" ? rows[0] : rows) as unknown[] };
};

/** All the answers, or the first thing that is wrong and no change at all. */
const togetherFrom = (
  sqlite: DatabaseSync,
  statements: readonly Asked[],
): Promise<Answer[]> => {
  const refusal = statements.map(refusalOf).find((each) => each !== null);
  if (refusal !== undefined) return Promise.reject(new Error(refusal));
  sqlite.exec("BEGIN");
  const answered = Result.try(() =>
    statements.map((asked) => answerFrom(sqlite, asked)),
  );
  sqlite.exec(Result.isSuccess(answered) ? "COMMIT" : "ROLLBACK");
  return Result.isSuccess(answered)
    ? Promise.resolve(answered.success)
    : Promise.reject(answered.failure);
};

const dialect = new SQLiteAsyncDialect();

const inputOf = (value: unknown): SQLInputValue => {
  if (value === null || typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "bigint") return value;
  if (value instanceof Uint8Array) return value;
  throw new TypeError(`A database can't keep this: ${typeof value}`);
};

const writeAllTo =
  (sqlite: DatabaseSync) =>
  async (writes: Writes): Promise<void> => {
    const statements = writes.map((write): Asked => {
      const { sql, params } = dialect.sqlToQuery(write.getSQL());
      return { sql, params: params.map(inputOf), method: "run" };
    });
    await togetherFrom(sqlite, statements);
  };

/**
 * A database in memory for tests, which takes and refuses what D1 does. Give it
 * the tables with `migrated` of `packages/config`.
 */
export const openMemory = <Tables extends Record<string, unknown> = AnyTables>(
  sqlite: DatabaseSync,
): Db<Tables> =>
  Object.assign(
    drizzle<Tables>(
      (sql, params, method) =>
        togetherFrom(sqlite, [{ sql, params, method }]).then(
          ([answer]) => answer ?? { rows: [] },
        ),
      (statements) => togetherFrom(sqlite, statements),
    ),
    { writeAll: writeAllTo(sqlite) },
  );
