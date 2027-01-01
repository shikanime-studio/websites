import type { SQLWrapper } from "drizzle-orm";
import type { BatchItem, BatchResponse } from "drizzle-orm/batch";
import type { BaseSQLiteDatabase, SQLiteTable } from "drizzle-orm/sqlite-core";
import { getTableColumns } from "drizzle-orm";
import { Array, Context, Effect } from "effect";

/** The tables of any app. */
export type AnyTables = Record<string, unknown>;

/** Statements that go together. There is at least one. */
export type Statements = readonly [
  BatchItem<"sqlite">,
  ...BatchItem<"sqlite">[],
];

/** Written-out SQL that goes together. There is at least one. */
export type Writes = readonly [SQLWrapper, ...SQLWrapper[]];

/** Runs statements together. */
export interface Batching {
  /** Runs all of them in their order, or none when one fails. */
  readonly batch: <const T extends Statements>(
    statements: T,
  ) => Promise<BatchResponse<T>>;
  /**
   * The same for SQL that was written out, which `batch` can't take from
   * Drizzle on every host. Its answer is not the same everywhere, so use none.
   */
  readonly writeAll: (writes: Writes) => Promise<unknown>;
}

/** A database that speaks SQLite, as Drizzle writes to it. */
export type Db<Tables extends Record<string, unknown> = AnyTables> =
  BaseSQLiteDatabase<"async", unknown, Tables> & Batching;

/** The database of the app that runs. */
export class Database extends Context.Service<Database, Db>()(
  "@shikanime-studio/platform/Database",
) {}

/** Asks the database. When it fails, that is a mistake of ours. */
export const query = <A>(
  ask: (db: Db) => Promise<A>,
): Effect.Effect<A, never, Database> =>
  Effect.flatMap(Database, (db) => Effect.promise(() => ask(db)));

/** The most values that one statement may have. */
export const MostValues = 100;

/** What a statement needs besides the list that it is given. */
export interface Besides {
  /** How many values the rest of the statement has. */
  readonly besides?: number;
}

/** A long list in parts, each short enough for `inArray` of one statement. */
export const partsOf = <A>(
  values: Iterable<A>,
  { besides = 10 }: Besides = {},
): Array.NonEmptyArray<A>[] =>
  Array.chunksOf(values, Math.max(1, MostValues - besides));

/** Rows for a table in parts, each few enough for one `insert`. */
export const rowsFor = <Table extends SQLiteTable>(
  table: Table,
  rows: Iterable<Table["$inferInsert"]>,
): Array.NonEmptyArray<Table["$inferInsert"]>[] => {
  const width = Object.keys(getTableColumns(table)).length;
  return Array.chunksOf(rows, Math.max(1, Math.floor(MostValues / width)));
};
