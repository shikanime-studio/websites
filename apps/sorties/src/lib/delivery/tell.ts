import { and, eq, isNull } from "drizzle-orm";
import { Clock, Effect } from "effect";
import * as schema from "../../schema";
import { Database, membersOf } from "../database";

/**
 * Tells everyone else on a sortie that there are files. As with photos, the
 * first ones after a shoot mark it ready.
 */
export const tellOthers = Effect.fnUntraced(function* (
  sortieId: number,
  userId: string,
) {
  const db = yield* Database;
  const now = new Date(yield* Clock.currentTimeMillis);
  yield* Effect.promise(async () => {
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
    if (!sortie) return;
    const members = await membersOf(db, sortie);
    const told = members.filter((member) => member.id !== userId);
    // D1 takes 100 values in a statement, and a row has eight.
    for (let at = 0; at < told.length; at += 10) {
      await db.insert(schema.notifications).values(
        told.slice(at, at + 10).map((member) => ({
          userId: member.id,
          type: "files_ready",
          title: "Files ready",
          message: `${sortie.title}: files are ready to download`,
          relatedId: sortieId,
          relatedType: "sortie",
          createdAt: now,
        })),
      );
    }
  });
});
