import type { Db, SortieRow } from "../database";
import { SortieNotFound } from "@shikanime-studio/sorties-sdk/contract";
import { eq } from "drizzle-orm";
import { Effect } from "effect";
import * as schema from "../../schema";
import { Database, withoutAddresses } from "../database";
import { parseGuests } from "./sharing";

/** Asks the database. When it fails, that is a mistake of ours. */
export const query = <A>(ask: (db: Db) => PromiseLike<A>) =>
  Effect.flatMap(Database, (db) => Effect.promise(async () => ask(db)));

/** A sortie as its pages have it. */
export const shownTo = (userId: string, sortie: SortieRow) => {
  const shown = withoutAddresses(sortie, userId);
  return { ...shown, guests: parseGuests(shown.guests) };
};

const orNotFound = (rows: readonly SortieRow[]) =>
  rows[0] === undefined
    ? Effect.fail(new SortieNotFound())
    : Effect.succeed(rows[0]);

/** The sortie that a link opens. */
export const sortieBy = (token: string) =>
  query((db) =>
    db
      .select()
      .from(schema.sorties)
      .where(eq(schema.sorties.shareToken, token))
      .limit(1),
  ).pipe(Effect.flatMap(orNotFound));

export const sortieWithId = (id: string) =>
  query((db) =>
    db.select().from(schema.sorties).where(eq(schema.sorties.id, id)).limit(1),
  ).pipe(Effect.flatMap(orNotFound));

/** For the two who own it. To anyone else, it is as if it was not there. */
export const ownSortie = Effect.fnUntraced(function* (
  id: string,
  userId: string,
) {
  const sortie = yield* sortieWithId(id);
  return [sortie.ledBy, sortie.requestedBy].includes(userId)
    ? sortie
    : yield* new SortieNotFound();
});
