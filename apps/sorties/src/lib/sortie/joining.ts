import { Database } from "@shikanime-studio/platform";
import { Clock, Effect } from "effect";
import * as schema from "../../schema";
import { sortieBy } from "./find";

interface Person {
  readonly id: string;
  readonly name: string;
}

/** Someone who is signed in comes along, by the link of a sortie. */
export const joinByLink = Effect.fnUntraced(function* (
  { id: userId, name }: Person,
  token: string,
) {
  const { id: sortieId } = yield* sortieBy(token);
  const createdAt = new Date(yield* Clock.currentTimeMillis);
  yield* Database.query(async (db) => {
    await db
      .insert(schema.sortieAttendees)
      .values({ sortieId, userId, createdAt })
      .onConflictDoNothing();
  });
  return { name };
});
