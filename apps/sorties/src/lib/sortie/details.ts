import type { ConstraintDecoder } from "effect/Schema";
import type { SortieRow } from "../database";
import { eq } from "drizzle-orm";
import { Clock, Effect, Schema } from "effect";
import { ApiError } from "../../rpc/contract";
import * as schema from "../../schema";
import { Database } from "../database";
import { Guests, Notes } from "../inputs";
import { asOwner } from "../planner/plan";

/** What is said of a sortie once it exists, by who runs it. */

const tidy = <S extends ConstraintDecoder<unknown>>(shape: S, input: unknown) =>
  Schema.decodeUnknownEffect(shape)(input).pipe(
    Effect.mapError(({ message }) => new ApiError({ message })),
  );

const update = Effect.fnUntraced(function* (
  sortie: SortieRow,
  change: Partial<typeof schema.sorties.$inferInsert>,
) {
  const db = yield* Database;
  const updatedAt = new Date(yield* Clock.currentTimeMillis);
  yield* Effect.promise(async () => {
    await db
      .update(schema.sorties)
      .set({ ...change, updatedAt })
      .where(eq(schema.sorties.id, sortie.id));
  });
});

/** What to bring, or where to meet. */
export const setNotes = Effect.fnUntraced(function* (
  viewerId: string,
  { token, notes }: { token: string; notes: string },
) {
  const { sortie } = yield* asOwner(token, viewerId);
  const description = yield* tidy(Notes, notes);
  yield* update(sortie, { description: description || null });
});

/** Everyone who gets the event of the calendar, in the place of the last. */
export const setGuests = Effect.fnUntraced(function* (
  viewerId: string,
  { token, guests: asked }: { token: string; guests: unknown },
) {
  const { sortie } = yield* asOwner(token, viewerId);
  const guests = yield* tidy(Guests, asked);
  yield* update(sortie, { guests: [...guests] });
});
