import type { PublicPageType } from "@shikanime-studio/links-sdk/contract";
import type { PagePolicy } from "../policy";
import { Handles } from "@shikanime-studio/accounts-sdk/handles";
import { accountsIdsOf } from "@shikanime-studio/foundation/news/teller";
import { Database } from "@shikanime-studio/platform";
import { and, eq, ne } from "drizzle-orm";
import { Effect, Option } from "effect";
import { accounts, pages, users } from "../../schema";
import { listLinks } from "./links";

/** The page of someone, for themselves and for everyone else. */

type Reading = Pick<PagePolicy, "sortieKnownFor"> & { readonly now: Date };

const pageOf = (userId: string) =>
  Effect.map(
    Database.query((db) =>
      db.select().from(pages).where(eq(pages.userId, userId)),
    ),
    ([page]) => page,
  );

/** Keeps the handle that Accounts has for someone, for when it is away. */
const keepHandle = Effect.fnUntraced(function* (
  userId: string,
  handle: string | null,
) {
  if (handle !== null) {
    // Whoever had it before gave it up in Accounts.
    yield* Database.query((db) =>
      db
        .update(pages)
        .set({ handle: null })
        .where(and(eq(pages.handle, handle), ne(pages.userId, userId))),
    );
  }
  yield* Database.query((db) =>
    db
      .insert(pages)
      .values({ userId, handle })
      .onConflictDoUpdate({ target: pages.userId, set: { handle } }),
  );
});

/** What Accounts says, or none when it did not answer. */
const told = <A>(asked: Effect.Effect<A, unknown>) =>
  asked.pipe(
    Effect.tapError((error) =>
      Effect.logWarning("Accounts did not say whose a handle is", error),
    ),
    Effect.option,
  );

const handleOf = Effect.fnUntraced(function* (
  userId: string,
  known: string | null,
) {
  const [person] = yield* Database.query((db) =>
    accountsIdsOf(db, accounts, [userId]),
  );
  if (person === undefined) return known;
  const answer = yield* told((yield* Handles).handleOf(person));
  if (Option.isNone(answer)) return known;
  const handle = Option.getOrNull(answer.value);
  if (handle !== known) yield* keepHandle(userId, handle);
  return handle;
});

/** The page of who is signed in, with links that nobody else sees any more. */
export const readOwnPage = Effect.fn("readOwnPage")(function* (
  userId: string,
  reading: Reading,
) {
  const page = yield* pageOf(userId);
  return {
    handle: yield* handleOf(userId, page?.handle ?? null),
    about: page?.about ?? "",
    links: yield* listLinks(userId, reading),
  };
});

export const setAbout = Effect.fn("setAbout")(function* (
  userId: string,
  written: string,
) {
  const about = written || null;
  yield* Database.query((db) =>
    db
      .insert(pages)
      .values({ userId, about })
      .onConflictDoUpdate({ target: pages.userId, set: { about } }),
  );
});

const holderByCopy = (handle: string) =>
  Effect.map(
    Database.query((db) =>
      db
        .select({ userId: pages.userId })
        .from(pages)
        .where(eq(pages.handle, handle)),
    ),
    ([page]) => page?.userId ?? null,
  );

/** Someone of this app by their id in Accounts. */
const userOf = (person: string) =>
  Effect.map(
    Database.query((db) =>
      db
        .select({ userId: accounts.userId })
        .from(accounts)
        .where(
          and(
            eq(accounts.providerId, "accounts"),
            eq(accounts.accountId, person),
          ),
        ),
    ),
    ([account]) => account?.userId ?? null,
  );

/** Who has a handle now, as Accounts says, or as it last said. */
const holderOf = Effect.fnUntraced(function* (handle: string) {
  const answer = yield* told((yield* Handles).holderOf(handle));
  if (Option.isNone(answer)) return yield* holderByCopy(handle);
  return Option.isNone(answer.value) ? null : yield* userOf(answer.value.value);
});

/**
 * Someone's page as everyone sees it, or null while there is nothing on it. A
 * sortie that is over is not.
 */
export const readPage = Effect.fn("readPage")(function* (
  handle: string,
  reading: Reading,
) {
  const userId = yield* holderOf(handle);
  if (userId === null) return null;
  const links = (yield* listLinks(userId, reading)).filter(
    ({ sortie }) => sortie?.state !== "over",
  );
  const [person] = yield* Database.query((db) =>
    db
      .select({ name: users.name, picture: users.image })
      .from(users)
      .where(eq(users.id, userId)),
  );
  if (links.length === 0 || person === undefined) return null;
  const page: PublicPageType = {
    ...{ handle, ...person, links },
    about: (yield* pageOf(userId))?.about ?? "",
  };
  return page;
});
