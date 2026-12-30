import type { CreateSortieInputType } from "@shikanime-studio/sorties-sdk/contract";
import type { SortieRow } from "../database";
import {
  NoPhotographer,
  NotTakingRequests,
} from "@shikanime-studio/sorties-sdk/contract";
import { and, eq } from "drizzle-orm";
import { Clock, Effect } from "effect";
import * as schema from "../../schema";
import { castOf } from "../cast";
import { NewSortie, take } from "../inputs";
import { sortieNews, Teller } from "../news/news";
import { pageOwner } from "../people/handles";
import { addSubjects } from "../subject/sortie-subjects";
import { query, shownTo } from "./find";
import { insertCast } from "./on-set";
import { createShareToken } from "./sharing";

interface Person {
  readonly id: string;
  readonly name: string;
}

/** Whose page it is, if they take requests. */
const leadAt = Effect.fnUntraced(function* (userId: string, handle: string) {
  const { photographerProfiles: profiles, users } = schema;
  const ownerId = yield* pageOwner(handle);
  const [named] = yield* query((db) =>
    db
      .select({
        id: users.id,
        name: users.name,
        requests: profiles.requestPolicy,
      })
      .from(profiles)
      .innerJoin(users, eq(users.id, profiles.userId))
      .where(eq(profiles.userId, ownerId ?? ""))
      .limit(1),
  );
  if (!named) return yield* new NoPhotographer({ asked: "handle" });
  return named.requests === "closed" && named.id !== userId
    ? yield* new NotTakingRequests()
    : named;
});

const leadWith = Effect.fnUntraced(function* (email: string) {
  const { users } = schema;
  const [named] = yield* query((db) =>
    db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(eq(users.email, email))
      .limit(1),
  );
  return named ?? (yield* new NoPhotographer({ asked: "email" }));
});

/**
 * A request may name a photographer, but the plan can also start as a
 * self-managed shoot: the creator holds the lead role until someone accepts an
 * invite.
 */
const leadOf = (
  user: Person,
  asked: {
    readonly handle?: string | undefined;
    readonly email?: string | undefined;
  },
): Effect.Effect<
  Person,
  NoPhotographer | NotTakingRequests,
  Effect.Services<ReturnType<typeof leadAt>>
> => {
  if (asked.handle) return leadAt(user.id, asked.handle);
  return asked.email ? leadWith(asked.email) : Effect.succeed(user);
};

/** The sortie that was sent before, as the answer to it got lost. */
const sentBefore = (userId: string, shareToken: string) => {
  const { sorties } = schema;
  return query((db) =>
    db
      .select()
      .from(sorties)
      .where(
        and(
          eq(sorties.shareToken, shareToken),
          eq(sorties.requestedBy, userId),
        ),
      )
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

/** Names who is there from the start, and asks the photographer. */
const beginShoot = Effect.fnUntraced(function* (
  sortie: SortieRow,
  user: Person,
  lead: Person,
) {
  const isOwn = lead.id === user.id;
  const onSet = castOf([], lead.name, isOwn ? null : user.name);
  yield* query((db) => insertCast(db, sortie.id, onSet, sortie.createdAt));
  if (isOwn) return;
  const tell = yield* Teller;
  yield* tell([lead.id], sortieNews("sortie_requested", sortie, user.name));
});

/** Makes a sortie, once: one that is sent twice is still one. */
export const createSortie = Effect.fnUntraced(function* (
  user: Person,
  asked: CreateSortieInputType,
) {
  const {
    photographerEmail: email,
    photographerHandle: handle,
    window,
    guests,
    shareToken = createShareToken(),
    subjects = [],
    ...input
  } = yield* take(NewSortie, asked);
  const isShoot = input.kind === "shoot";
  const lead = yield* leadOf(user, isShoot ? { handle, email } : {});
  const now = new Date(yield* Clock.currentTimeMillis);
  const [sortie] = yield* query((db) =>
    db
      .insert(schema.sorties)
      .values({
        ...input,
        ...window,
        description: input.description || null,
        locationName: input.locationName || null,
        locationAddress: input.locationAddress || null,
        // There is nobody to ask when you run it yourself.
        status: lead.id === user.id ? "accepted" : "requested",
        ledBy: lead.id,
        requestedBy: user.id,
        shareToken,
        guests: [...guests],
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing({ target: schema.sorties.shareToken })
      .returning(),
  );
  if (!sortie) {
    const before = yield* sentBefore(user.id, shareToken);
    // The first one may have been cut short before it got here.
    yield* addSubjects(before.id, subjects);
    return shownTo(user.id, before);
  }
  yield* addSubjects(sortie.id, subjects);
  if (isShoot) yield* beginShoot(sortie, user, lead);
  return shownTo(user.id, sortie);
});
