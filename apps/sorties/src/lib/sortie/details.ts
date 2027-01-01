import type { SortieRow } from "../database";
import { Database } from "@shikanime-studio/platform";
import { eq } from "drizzle-orm";
import { Clock, Effect, Schema } from "effect";
import * as schema from "../../schema";
import { Guests, take } from "../inputs";
import { asOwner } from "../planner/plan";

/** What is said of a sortie once it exists, by who runs it. */

const GuestsField = Schema.Struct({ guests: Guests });

const update = Effect.fnUntraced(function* (
  sortie: SortieRow,
  change: Partial<typeof schema.sorties.$inferInsert>,
) {
  const db = yield* Database.Database;
  const updatedAt = new Date(yield* Clock.currentTimeMillis);
  yield* Effect.promise(async () => {
    await db
      .update(schema.sorties)
      .set({ ...change, updatedAt })
      .where(eq(schema.sorties.id, sortie.id));
  });
});

/** Everyone who gets the event of the calendar, in the place of the last. */
export const setGuests = Effect.fnUntraced(function* (
  viewerId: string,
  { token, guests: asked }: { token: string; guests: unknown },
) {
  const { sortie } = yield* asOwner(token, viewerId);
  const { guests } = yield* take(GuestsField, { guests: asked });
  yield* update(sortie, { guests: [...guests] });
});
