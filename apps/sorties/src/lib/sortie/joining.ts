import { InviteOver } from "@shikanime-studio/sorties-sdk/contract";
import { and, eq } from "drizzle-orm";
import { Clock, Effect } from "effect";
import * as schema from "../../schema";
import { createInviteToken, isInviteUsable } from "../cast";
import { NewInvite, take } from "../inputs";
import { ownSortie, query, sortieBy } from "./find";

/** Coming along: by the link of a sortie, or by one that gives a role. */

interface Person {
  readonly id: string;
  readonly name: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

const attend = Effect.fnUntraced(function* (sortieId: string, userId: string) {
  const createdAt = new Date(yield* Clock.currentTimeMillis);
  yield* query(async (db) => {
    await db
      .insert(schema.sortieAttendees)
      .values({ sortieId, userId, createdAt })
      .onConflictDoNothing();
  });
});

/** A signed-in visitor claims their seat on a shoot via the share link. */
export const joinByLink = Effect.fnUntraced(function* (
  { id: userId, name }: Person,
  token: string,
) {
  const { id } = yield* sortieBy(token);
  yield* attend(id, userId);
  return { name };
});

/**
 * Invitations are links, not usernames: the creator picks a role and gets a
 * URL that grants it on this shoot. The link is the capability — no account
 * lookup, no email.
 */
export const createInvite = Effect.fnUntraced(function* (
  userId: string,
  asked: unknown,
) {
  const { sortieId, role, label, days } = yield* take(NewInvite, asked);
  const sortie = yield* ownSortie(sortieId, userId);
  const now = yield* Clock.currentTimeMillis;
  const [invite] = yield* query((db) =>
    db
      .insert(schema.sortieInvites)
      .values({
        sortieId: sortie.id,
        token: createInviteToken(),
        role,
        label: label || null,
        expiresAt: days > 0 ? new Date(now + days * DAY_MS) : null,
        createdBy: userId,
        createdAt: new Date(now),
      })
      .returning(),
  );
  return invite ?? (yield* Effect.die(new Error("The link was not kept")));
});

export const revokeInvite = Effect.fnUntraced(function* (
  userId: string,
  { sortieId, inviteId }: { sortieId: string; inviteId: string },
) {
  const { id } = yield* ownSortie(sortieId, userId);
  const { sortieInvites: invites } = schema;
  const revokedAt = new Date(yield* Clock.currentTimeMillis);
  const revoked = yield* query((db) =>
    db
      .update(invites)
      .set({ revokedAt })
      .where(and(eq(invites.id, inviteId), eq(invites.sortieId, id)))
      .returning({ id: invites.id }),
  );
  return revoked.length === 0 ? yield* new InviteOver() : { ok: true as const };
});

/** The invitation, as long as it can be used for this sortie. */
const usableInvite = Effect.fnUntraced(function* (
  sortieId: string,
  token: string,
) {
  const { sortieInvites: invites } = schema;
  const [invite] = yield* query((db) =>
    db.select().from(invites).where(eq(invites.token, token)).limit(1),
  );
  const now = new Date(yield* Clock.currentTimeMillis);
  // The URL names one shoot and one invite: they have to agree, otherwise a
  // link minted for another shoot could be redeemed through this recap.
  return invite?.sortieId === sortieId && isInviteUsable(invite, now)
    ? invite
    : yield* new InviteOver();
});

/** Accepting a link adds you to the cast with the role it carried. */
export const joinByInvite = Effect.fnUntraced(function* (
  { id: userId, name }: Person,
  { shareToken, inviteToken }: { shareToken: string; inviteToken: string },
) {
  const { id: sortieId } = yield* sortieBy(shareToken);
  const { role } = yield* usableInvite(sortieId, inviteToken);
  const createdAt = new Date(yield* Clock.currentTimeMillis);
  yield* query(async (db) => {
    await db
      .insert(schema.sortieCast)
      .values({ sortieId, role, userId, displayName: name, createdAt })
      .onConflictDoNothing();
  });
  // The recap page counts attendees; keep the two views consistent.
  yield* attend(sortieId, userId);
  return { role, name };
});
