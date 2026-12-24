import type { SQL } from "drizzle-orm";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";
import { and, eq, gte, lt, or } from "drizzle-orm";

/**
 * Rows whose id is `id`, or `id/` and more: a batch is stored as `id/0`,
 * `id/1` and so on. The id comes from the address, so it is compared as text
 * and never as a pattern, where `%` would stand for any id.
 */
export const ofTransfer = (column: SQLiteColumn, id: string): SQL =>
  // "0" is the character right after "/".
  or(eq(column, id), and(gte(column, `${id}/`), lt(column, `${id}0`)))!;
