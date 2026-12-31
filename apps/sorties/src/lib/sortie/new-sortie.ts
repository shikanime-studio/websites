import type { CreateSortieInputType } from "@shikanime-studio/sorties-sdk/contract";
import { and, eq } from "drizzle-orm";
import { Clock, Effect } from "effect";
import * as schema from "../../schema";
import { NewSortie, take } from "../inputs";
import { addSubjects } from "../subject/sortie-subjects";
import { query } from "./find";
import { createShareToken } from "./sharing";
import { shownTo } from "./shown";

/** The sortie that was sent before, as the answer to it got lost. */
const sentBefore = (userId: string, shareToken: string) => {
  const { sorties } = schema;
  return query((db) =>
    db
      .select()
      .from(sorties)
      .where(and(eq(sorties.shareToken, shareToken), eq(sorties.ledBy, userId)))
      .limit(1),
  ).pipe(
    Effect.flatMap(([sortie]) =>
      sortie
        ? Effect.succeed(sortie)
        : // Its token is made at random on the device, out of 2^96.
          Effect.die(new Error("Two people made the same link")),
    ),
  );
};

/** Makes a sortie, once: one that is sent twice is still one. */
export const createSortie = Effect.fnUntraced(function* (
  userId: string,
  asked: CreateSortieInputType,
) {
  const {
    window,
    guests,
    shareToken = createShareToken(),
    subjects = [],
    ...input
  } = yield* take(NewSortie, asked);
  const time = yield* Clock.currentTimeMillis;
  const now = new Date(time);
  const [sortie] = yield* query((db) =>
    db
      .insert(schema.sorties)
      .values({
        ...input,
        ...window,
        description: input.description || null,
        locationName: input.locationName || null,
        locationAddress: input.locationAddress || null,
        kind: "outing",
        status: "accepted",
        ledBy: userId,
        requestedBy: userId,
        shareToken,
        guests: [...guests],
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing({ target: schema.sorties.shareToken })
      .returning(),
  );
  if (!sortie) {
    const before = yield* sentBefore(userId, shareToken);
    // The first one may have been cut short before it got here.
    yield* addSubjects(before.id, subjects);
    return shownTo(userId, before, time);
  }
  yield* addSubjects(sortie.id, subjects);
  return shownTo(userId, sortie, time);
});
