import type { PageLinkType } from "@shikanime-studio/links-sdk/contract";
import type { SQL } from "drizzle-orm";
import type { PagePolicy } from "../policy";
import {
  AlreadyThere,
  NoLink,
  PageFull,
} from "@shikanime-studio/links-sdk/contract";
import { Database } from "@shikanime-studio/platform";
import { and, asc, count, desc, eq, gt, lt, max, ne } from "drizzle-orm";
import { Effect, Option } from "effect";
import { linkSorties, pageLinks } from "../../schema";
import { usualName } from "./service-of";
import { keepSortie, refreshed, sortieAt } from "./sorties";

/** The links of someone's page, and all that they do with them. */

/** What someone writes of a link, by its address and maybe a name. */
export interface Written {
  readonly url: string;
  readonly name: string;
}

interface Doing {
  readonly now: Date;
  /** Where Sorties is. */
  readonly site: string;
}

const own = (userId: string, id: string) =>
  and(eq(pageLinks.userId, userId), eq(pageLinks.id, id));

const shownAs =
  (now: Date) =>
  ({
    link: { id, name, targetUrl },
    sortie,
  }: {
    readonly link: typeof pageLinks.$inferSelect;
    readonly sortie: typeof linkSorties.$inferSelect | null;
  }): PageLinkType => ({
    ...{ id, name, url: targetUrl },
    sortie: sortie && {
      startsLocal: sortie.startsLocal,
      state: sortie.overAt !== null && sortie.overAt <= now ? "over" : "coming",
    },
  });

/** Every link of someone's page, from the top. */
export const listLinks = Effect.fn("listLinks")(function* (
  userId: string,
  options: Pick<PagePolicy, "sortieKnownFor"> & Pick<Doing, "now">,
) {
  const rows = yield* Database.query((db) =>
    db
      .select({ link: pageLinks, sortie: linkSorties })
      .from(pageLinks)
      .leftJoin(linkSorties, eq(linkSorties.linkId, pageLinks.id))
      .where(eq(pageLinks.userId, userId))
      .orderBy(asc(pageLinks.position)),
  );
  return (yield* refreshed(rows, options)).map(shownAs(options.now));
});

/** What is kept of a link, with the name that Sorties has for a sortie. */
const readWritten = Effect.fnUntraced(function* (
  { url, name }: Written,
  { site }: Pick<Doing, "site">,
) {
  const sortie = yield* sortieAt(url, { site });
  return {
    sortie,
    row: {
      targetUrl: url,
      name: Option.match(sortie, {
        onNone: () => name || usualName(url),
        onSome: ({ title }) => title,
      }),
    },
  };
});

/** Adds a link below the others. */
export const addLink = Effect.fn("addLink")(function* (
  userId: string,
  written: Written,
  { mostLinks, ...doing }: Doing & Pick<PagePolicy, "mostLinks">,
) {
  const [found] = yield* Database.query((db) =>
    db
      .select({ count: count(), last: max(pageLinks.position) })
      .from(pageLinks)
      .where(eq(pageLinks.userId, userId)),
  );
  if ((found?.count ?? 0) >= mostLinks) {
    return yield* new PageFull({ most: mostLinks });
  }
  const { row, sortie } = yield* readWritten(written, doing);
  const [added] = yield* Database.query((db) =>
    db
      .insert(pageLinks)
      .values({
        ...{ ...row, id: crypto.randomUUID(), userId },
        ...{ position: (found?.last ?? 0) + 1, addedAt: doing.now },
      })
      .onConflictDoNothing()
      .returning({ id: pageLinks.id }),
  );
  if (added === undefined) return yield* new AlreadyThere();
  yield* keepSortie(added.id, sortie, doing);
});

const orNoLink = <A>(rows: readonly A[]) =>
  rows[0] === undefined ? Effect.fail(new NoLink()) : Effect.succeed(rows[0]);

const ownLink = (userId: string, id: string) =>
  Database.query((db) =>
    db.select().from(pageLinks).where(own(userId, id)),
  ).pipe(Effect.flatMap(orNoLink));

/** Gives a link another address or name. It keeps its place. */
export const changeLink = Effect.fn("changeLink")(function* (
  userId: string,
  { id, ...written }: Written & { readonly id: string },
  doing: Doing,
) {
  yield* ownLink(userId, id);
  const { row, sortie } = yield* readWritten(written, doing);
  const same = yield* Database.query((db) =>
    db
      .select({ id: pageLinks.id })
      .from(pageLinks)
      .where(
        and(
          eq(pageLinks.userId, userId),
          eq(pageLinks.targetUrl, row.targetUrl),
          ne(pageLinks.id, id),
        ),
      ),
  );
  if (same.length > 0) return yield* new AlreadyThere();
  yield* Database.query((db) =>
    db.update(pageLinks).set(row).where(own(userId, id)),
  );
  yield* keepSortie(id, sortie, doing);
});

export const removeLink = Effect.fn("removeLink")(function* (
  userId: string,
  id: string,
) {
  const gone = yield* Database.query((db) =>
    db.delete(pageLinks).where(own(userId, id)).returning({ id: pageLinks.id }),
  );
  yield* orNoLink(gone);
});

/** Which links are on the way, the nearest first. */
const beyond = (way: "up" | "down", position: number): [SQL, SQL] =>
  way === "up"
    ? [lt(pageLinks.position, position), desc(pageLinks.position)]
    : [gt(pageLinks.position, position), asc(pageLinks.position)];

/** Changes places with the next one on the way. At the end, it stays. */
export const moveLink = Effect.fn("moveLink")(function* (
  userId: string,
  { id, way }: { readonly id: string; readonly way: "up" | "down" },
) {
  const { position } = yield* ownLink(userId, id);
  const [isBeyond, nearest] = beyond(way, position);
  const [next] = yield* Database.query((db) =>
    db
      .select()
      .from(pageLinks)
      .where(and(eq(pageLinks.userId, userId), isBeyond))
      .orderBy(nearest)
      .limit(1),
  );
  if (next === undefined) return;
  const put = (id: string, position: number) =>
    Database.query((db) =>
      db.update(pageLinks).set({ position }).where(own(userId, id)),
    );
  yield* put(id, next.position);
  yield* put(next.id, position);
});
