import type { AskedApp } from "@shikanime-studio/app/access/ask";
import type { AccountsClient } from "@shikanime-studio/app/auth/server";
import { askApp } from "@shikanime-studio/app/access/ask";
import { handlesPath, HandlesRpcs } from "@shikanime-studio/app/access/handles";
import { handlesScope } from "@shikanime-studio/app/access/handles-scope";
import { NotAuthorized } from "@shikanime-studio/app/access/not-authorized";
import { ownToken } from "@shikanime-studio/app/access/own-token";
import { and, eq, ne } from "drizzle-orm";
import { Context, Effect, Layer, Option } from "effect";
import { AccountsAway } from "../../rpc/contract";
import * as schema from "../../schema";
import { Database } from "../database";

const { accounts, photographerProfiles: profiles } = schema;

/** The handles that people have in Accounts, who are known by their id there. */
export class StudioHandles extends Context.Service<
  StudioHandles,
  {
    /** Whose it is, or null while nobody has it. */
    readonly holderOf: (
      handle: string,
    ) => Effect.Effect<string | null, AccountsAway>;
    /** The one of someone, or null while they have none. */
    readonly handleOf: (
      person: string,
    ) => Effect.Effect<string | null, AccountsAway>;
  }
>()("@shikanime-studio/sorties/StudioHandles") {}

/** Accounts, which Sorties asks in its own name: visitors may be strangers. */
export const studioHandlesAt = (client: AccountsClient) => {
  const token = ownToken({ accounts: client, scope: handlesScope });
  const url = `${client.accountsSite}${handlesPath}`;

  const asking = <A, E, R>(
    call: (app: AskedApp) => Effect.Effect<A, E, R>,
  ): Effect.Effect<A, AccountsAway, R> =>
    token.get.pipe(
      Effect.flatMap((token) => call({ url, token, within: "3 seconds" })),
      // The token may be one that Accounts no longer takes.
      Effect.tapError(() => token.forget),
      Effect.retry({
        times: 1,
        while: (error) => error instanceof NotAuthorized,
      }),
      // Someone waits for a page, which has the copy that is here.
      Effect.timeout("4 seconds"),
      Effect.mapError((cause) => new AccountsAway({ cause })),
    );

  return Layer.succeed(StudioHandles, {
    holderOf: (handle) =>
      asking((app) =>
        askApp(HandlesRpcs, app, (accounts) => accounts.holderOf({ handle })),
      ),
    handleOf: (person) =>
      asking((app) =>
        askApp(HandlesRpcs, app, (accounts) => accounts.handleOf({ person })),
      ),
  });
};

/** What Accounts said, or `none` when it said nothing. */
const ifThere = <A, R>(asked: Effect.Effect<A, AccountsAway, R>) =>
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
  const { holderOf, handleOf } = yield* StudioHandles;
  const holder = yield* ifThere(holderOf(handle));

  if (Option.isSome(holder) && holder.value !== null) {
    const person = holder.value;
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
      : yield* handleOf(person).pipe(ifThere, Effect.map(Option.getOrNull));
  if (now === null) return kept.userId;
  // They have another one since, so nothing is here any more.
  yield* remember(kept.userId, now);
  return null;
});

/** The handle of someone here, or null until they choose one in Accounts. */
export const handleOfUser = Effect.fnUntraced(function* (userId: string) {
  const db = yield* Database;
  const { handleOf } = yield* StudioHandles;
  const person = yield* personOf(userId);
  const now =
    person === null
      ? null
      : yield* handleOf(person).pipe(ifThere, Effect.map(Option.getOrNull));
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
