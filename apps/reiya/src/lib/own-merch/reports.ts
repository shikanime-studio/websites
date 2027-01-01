import type { ReportedItemType } from "@shikanime-studio/reiya-sdk/own-merch";
import { Database } from "@shikanime-studio/platform";
import { NoItem } from "@shikanime-studio/reiya-sdk/own-merch";
import { and, desc, eq, isNotNull, or } from "drizzle-orm";
import { Array as Arr, Effect } from "effect";
import { itemReports, items, makers } from "../../schema";
import { isShown } from "../merch";

/** What people say is wrong with merch, and what the studio does about it. */

/** Tells the studio what is wrong with a piece. Again, it replaces the first. */
export const reportItem = Effect.fn("reportItem")(function* (
  sentBy: string,
  { id, reason }: { readonly id: string; readonly reason: string },
  { now }: { readonly now: Date },
) {
  const there = yield* Database.query((db) =>
    db
      .select({ id: items.id })
      .from(items)
      .where(and(eq(items.id, id), isShown))
      .get(),
  );
  if (!there) return yield* new NoItem();
  const said = { reason, sentAt: now };
  yield* Database.query((db) =>
    db
      .insert(itemReports)
      .values({ itemId: id, sentBy, ...said })
      .onConflictDoUpdate({
        target: [itemReports.itemId, itemReports.sentBy],
        set: said,
      }),
  );
});

/** What was reported or taken down, the last reported first. */
export const listReported = Effect.fn("listReported")(function* () {
  const rows = yield* Database.query((db) =>
    db
      .select({
        item: {
          id: items.id,
          name: items.name,
          hiddenSince: items.hiddenSince,
        },
        artist: makers.name,
        reason: itemReports.reason,
      })
      .from(items)
      .leftJoin(itemReports, eq(itemReports.itemId, items.id))
      .leftJoin(makers, eq(makers.id, items.makerId))
      .where(or(isNotNull(itemReports.itemId), isNotNull(items.hiddenSince)))
      .orderBy(desc(itemReports.sentAt), items.id),
  );
  return Object.values(Arr.groupBy(rows, ({ item }) => `item-${item.id}`)).map(
    (said): ReportedItemType => {
      const [{ item, artist }] = said;
      return {
        ...{ id: item.id, name: item.name, artist },
        state: item.hiddenSince === null ? "shown" : "takenDown",
        reasons: said.flatMap(({ reason }) => reason ?? []),
      };
    },
  );
});

/** Shows a piece or takes it down. What was said of it is settled. */
export const settleReports = Effect.fn("settleReports")(function* (
  { id, state }: Pick<ReportedItemType, "id" | "state">,
  { now }: { readonly now: Date },
) {
  const [changed] = yield* Database.query((db) =>
    db.batch([
      db
        .update(items)
        .set({ hiddenSince: state === "takenDown" ? now : null })
        .where(eq(items.id, id))
        .returning({ id: items.id }),
      db.delete(itemReports).where(eq(itemReports.itemId, id)),
    ]),
  );
  if (changed.length === 0) return yield* new NoItem();
});
