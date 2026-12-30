import type { AppAway } from "@shikanime-studio/sdk/ask";
import { Handles } from "@shikanime-studio/accounts-sdk/handles";
import { and, eq, ne } from "drizzle-orm";
import { Effect, Option } from "effect";
import * as schema from "../../schema";
import { Database } from "../database";

const { accounts, photographerProfiles: profiles } = schema;

/** What Accounts said, or `none` when it said nothing. */
const ifThere = <A, R>(asked: Effect.Effect<A, AppAway, R>) =>
  asked.pipe(
    Effect.tapError((error) => Effect.logWarning("No handle", error)),
    Effect.option,
  );

const isLinked = eq(accounts.providerId, "accounts");

/** The id in Accounts of someone here, unless they never came by it. */
const personOf = Effect.fnUntraced(function* (userId: string) {
  const db = yield* Database;
  const [row] = yield* Effect.promise(() =>
    db
      .select({ person: accounts.accountId })
      .from(accounts)
      .where(and(isLinked, eq(accounts.userId, userId))),
  );
  return row?.person ?? null;
});

/** Keeps a copy with the page of someone, for when Accounts is away. */
const remember = Effect.fnUntraced(function* (userId: string, handle: string) {
  const db = yield* Database;
  yield* Effect.promise(async () => {
    // Whoever had it before has another by now, or none.
    await db
      .update(profiles)
      .set({ handle: null })
      .where(and(eq(profiles.handle, handle), ne(profiles.userId, userId)));
    await db
      .update(profiles)
      .set({ handle })
      .where(eq(profiles.userId, userId));
  });
});

/**
 * Whose page is at a handle, by their id here, or null for nobody's. Accounts
 * says who has it. The copy here counts while Accounts is away, and for who
 * has a page from before Accounts kept handles and chose none there since.
 */
export const pageOwner = Effect.fnUntraced(function* (handle: string) {
  const db = yield* Database;
  const { holderOf, handleOf } = yield* Handles;
  const holder = yield* ifThere(holderOf(handle));

  if (Option.isSome(holder) && Option.isSome(holder.value)) {
    const person = holder.value.value;
    const [row] = yield* Effect.promise(() =>
      db
        .select({ userId: profiles.userId, handle: profiles.handle })
        .from(accounts)
        .innerJoin(profiles, eq(profiles.userId, accounts.userId))
        .where(and(isLinked, eq(accounts.accountId, person))),
    );
    if (row && row.handle !== handle) yield* remember(row.userId, handle);
    return row?.userId ?? null;
  }

  const [kept] = yield* Effect.promise(() =>
    db
      .select({ userId: profiles.userId })
      .from(profiles)
      .where(eq(profiles.handle, handle)),
  );
  if (!kept || Option.isNone(holder)) return kept?.userId ?? null;
  const person = yield* personOf(kept.userId);
  const now =
    person === null
      ? null
      : yield* handleOf(person).pipe(
          ifThere,
          Effect.map(Option.flatten),
          Effect.map(Option.getOrNull),
        );
  if (now === null) return kept.userId;
  // They have another one since, so nothing is here any more.
  yield* remember(kept.userId, now);
  return null;
});

/** The handle of someone here, or null until they choose one in Accounts. */
export const handleOfUser = Effect.fnUntraced(function* (userId: string) {
  const db = yield* Database;
  const { handleOf } = yield* Handles;
  const person = yield* personOf(userId);
  const now =
    person === null
      ? null
      : yield* handleOf(person).pipe(
          ifThere,
          Effect.map(Option.flatten),
          Effect.map(Option.getOrNull),
        );
  if (now !== null) {
    yield* remember(userId, now);
    return now;
  }
  const [kept] = yield* Effect.promise(() =>
    db
      .select({ handle: profiles.handle })
      .from(profiles)
      .where(eq(profiles.userId, userId)),
  );
  return kept?.handle ?? null;
});
