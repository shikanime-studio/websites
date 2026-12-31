import type { Changes } from "@shikanime-studio/boites-sdk/boxes";
import type { OpenBox, Store } from "./store";
import { and, asc, eq, sql } from "drizzle-orm";
import { Effect } from "effect";
import { boxes, entries } from "../schema";
import { attempt } from "./attempt";
import { toEntry } from "./entries";

/**
 * What happened in a box since a device last asked, so that it does not read
 * every folder again. Each change of a box has a number, and an entry has that
 * of its last one.
 */

/** Entries in one answer. */
export const PageLength = 500;

/** How far a device got: the last entry it heard of, and what was forgotten. */
interface Cursor {
  readonly change: number;
  readonly id: string;
  /** What the box had forgotten then. */
  readonly forgotten: number;
}

/** After every id, for a device that heard of all there was. */
const Last = "~";

const Written = /^(\d{1,15})\.(\d{1,15})\.([\w-]*|~)$/;

const write = ({ change, forgotten, id }: Cursor) =>
  `${String(change)}.${String(forgotten)}.${id}`;

function readCursor(text: string): Cursor | null {
  const [, change, forgotten, id] = Written.exec(text) ?? [];
  return change === undefined || forgotten === undefined || id === undefined
    ? null
    : { change: Number(change), forgotten: Number(forgotten), id };
}

/** What changed after a cursor, and what the box had forgotten by then. */
const readSince = Effect.fnUntraced(function* (
  { db }: Store,
  boxId: string,
  last: Cursor | null,
  limit: number,
) {
  const [[box], rows] = yield* attempt(() =>
    // One batch, so that both are of the same instant.
    db.batch([
      db
        .select({ forgotten: boxes.lastForgottenChange })
        .from(boxes)
        .where(eq(boxes.id, boxId)),
      db
        .select()
        .from(entries)
        .where(
          and(
            eq(entries.boxId, boxId),
            sql`(${entries.lastChange}, ${entries.id})
              > (${last?.change ?? -1}, ${last?.id ?? ""})`,
          ),
        )
        .orderBy(asc(entries.lastChange), asc(entries.id))
        .limit(limit),
    ]),
  );
  return { forgotten: box?.forgotten ?? 0, rows };
});

/** Something was forgotten since then that this device may not have heard of. */
const missedSome = (last: Cursor, forgotten: number): boolean =>
  forgotten > last.forgotten &&
  (last.change < forgotten || (last.change === forgotten && last.id !== Last));

type EntryRow = typeof entries.$inferSelect;

const sortOut = (rows: readonly EntryRow[]) => ({
  changed: rows
    .filter(({ deletedAt }) => deletedAt === null)
    .map((row) => ({ folder: row.folderId, entry: toEntry(row) })),
  removed: rows
    .filter(({ deletedAt }) => deletedAt !== null)
    .map(({ id }) => id),
});

export const changesSince = Effect.fnUntraced(function* (
  store: Store,
  { id: boxId }: OpenBox,
  since: string | undefined,
  length = PageLength,
): Effect.fn.Return<Changes, Effect.Error<ReturnType<typeof attempt>>> {
  const last = since === undefined ? null : readCursor(since);
  if (since !== undefined && last === null) return { kind: "reset" };
  const { forgotten, rows } = yield* readSince(store, boxId, last, length + 1);
  if (last && missedSome(last, forgotten)) return { kind: "reset" };
  const isMore = rows.length > length;
  const page = rows.slice(0, length);
  const end = page.at(-1);
  return {
    kind: "changes",
    ...sortOut(page),
    next: write({
      change: end?.lastChange ?? last?.change ?? 0,
      id: isMore ? (end?.id ?? "") : Last,
      forgotten,
    }),
    more: isMore ? "yes" : "no",
  };
});
