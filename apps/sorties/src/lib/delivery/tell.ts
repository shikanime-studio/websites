import { and, eq, isNull } from "drizzle-orm";
import { Clock, Effect } from "effect";
import * as schema from "../../schema";
import { Database, membersOf } from "../database";
import { sortieNews, Teller } from "../news/news";
import { isFirstDelivery } from "../sortie/moment";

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
    const [sortie] = await db
      .select()
      .from(schema.sorties)
      .where(eq(schema.sorties.id, sortieId));
    if (!sortie) return null;
    if (isFirstDelivery(sortie, now.getTime())) {
      await db
        .update(schema.sorties)
        .set({ deliveryReadyAt: now, updatedAt: now })
        .where(
          and(
            eq(schema.sorties.id, sortieId),
            isNull(schema.sorties.deliveryReadyAt),
          ),
        );
    }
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
