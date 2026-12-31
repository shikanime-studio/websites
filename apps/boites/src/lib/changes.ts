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

export const changesSince = Effect.fnUntraced(function* (
  { db }: Store,
  box: OpenBox,
  since: string | undefined,
  length = PageLength,
): Effect.fn.Return<Changes, Effect.Error<ReturnType<typeof attempt>>> {
  const { id: boxId } = box;
  const last = since === undefined ? null : readCursor(since);
  if (since !== undefined && last === null) return { kind: "reset" };
  const [[found], rows] = yield* attempt(() =>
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
        .limit(length + 1),
    ]),
  );
  const forgotten = found?.forgotten ?? 0;
  // Something was forgotten since then that this device may not have heard of.
  if (last && forgotten > last.forgotten) {
    const isBefore =
      last.change < forgotten ||
      (last.change === forgotten && last.id !== Last);
    if (isBefore) return { kind: "reset" };
  }
  const isMore = rows.length > length;
  const page = rows.slice(0, length);
  const change = page.at(-1)?.lastChange ?? last?.change ?? 0;
  return {
    kind: "changes",
    changed: page
      .filter(({ deletedAt }) => deletedAt === null)
      .map((row) => ({ folder: row.folderId, entry: toEntry(box, row) })),
    removed: page
      .filter(({ deletedAt }) => deletedAt !== null)
      .map(({ id }) => id),
    next: write({
      change,
      id: isMore ? (page.at(-1)?.id ?? "") : Last,
      forgotten,
    }),
    more: isMore ? "yes" : "no",
  };
});
