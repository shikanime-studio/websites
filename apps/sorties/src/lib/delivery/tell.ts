import { and, eq, isNull } from "drizzle-orm";
import { Clock, Effect } from "effect";
import * as schema from "../../schema";
import { Database, membersOf } from "../database";
import { sortieNews, Teller } from "../news/news";

/**
 * Tells everyone else on a sortie that there are files. As with photos, the
 * first ones after a shoot mark it ready.
 */
export const tellOthers = Effect.fnUntraced(function* (
  sortieId: string,
  userId: string,
) {
  const db = yield* Database;
  const now = new Date(yield* Clock.currentTimeMillis);
  const told = yield* Effect.promise(async () => {
    await db
      .update(schema.sorties)
      .set({ deliveryReadyAt: now, updatedAt: now })
      .where(
        and(
          eq(schema.sorties.id, sortieId),
          eq(schema.sorties.kind, "shoot"),
          eq(schema.sorties.status, "completed"),
          isNull(schema.sorties.deliveryReadyAt),
        ),
      );
    const [sortie] = await db
      .select()
      .from(schema.sorties)
      .where(eq(schema.sorties.id, sortieId));
    if (!sortie) return null;
    const members = await membersOf(db, sortie);
    return {
      sortie,
      others: members.flatMap(({ id }) => (id === userId ? [] : [id])),
    };
  });
  if (!told) return;
  const tell = yield* Teller;
  yield* tell(told.others, sortieNews("files_ready", told.sortie));
});
