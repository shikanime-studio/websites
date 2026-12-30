import type { Access } from "@shikanime-studio/sdk/scopes";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";
import type { LinkedAccounts, ReadingDb } from "../news/teller";
import { accessProviderOf } from "@shikanime-studio/sdk/scopes";
import { and, eq } from "drizzle-orm";
import { Effect, Predicate, Schema } from "effect";

/** The part of a Better Auth server that knows what people allowed. */
interface TokenServer {
  api: {
    getAccessToken: (asked: {
      body: { accountId: string; userId: string };
    }) => Promise<{
      accessToken: string;
      accessTokenExpiresAt?: Date | undefined;
    }>;
  };
}

export interface AccessOptions {
  /** The app's Better Auth server, which `uses` the other app. */
  readonly auth: () => TokenServer;
  /** The app's database, where Better Auth keeps what people allowed. */
  readonly db: () => ReadingDb;
  readonly accounts: LinkedAccounts & { readonly id: SQLiteColumn };
}

/** What someone allowed this app to do in another one. */
export interface GivenAccess {
  readonly token: string;
  /** In milliseconds, or null when Accounts did not say. */
  readonly until: number | null;
  /** Who allowed it, as Accounts knows them. */
  readonly person: string;
}

const readRows = Schema.decodeUnknownSync(
  Schema.Array(
    Schema.Struct({
      id: Schema.NonEmptyString,
      person: Schema.NonEmptyString,
    }),
  ),
);

/** Better Auth's own refusal: there is no permission, or it was taken back. */
const isRefusal = (error: unknown) =>
  Predicate.hasProperty(error, "statusCode") && error.statusCode === 400;

/**
 * What a user of this app allowed it to do in another one, with a token that is
 * renewed when it is old. Null for someone who did not allow it, or not any
 * more. Fails with whatever kept Accounts or the database from saying.
 */
export const findAccess = (
  { auth, db, accounts }: AccessOptions,
  access: Access,
  userId: string,
): Effect.Effect<GivenAccess | null, unknown> =>
  Effect.tryPromise({
    try: async () => {
      const [permission] = readRows(
        await db()
          .select({ id: accounts.id, person: accounts.accountId })
          .from(accounts)
          .where(
            and(
              eq(accounts.providerId, accessProviderOf(access)),
              eq(accounts.userId, userId),
            ),
          )
          .limit(1),
      );
      if (!permission) return null;
      const { accessToken, accessTokenExpiresAt } =
        await auth().api.getAccessToken({
          body: { accountId: permission.id, userId },
        });
      return {
        token: accessToken,
        until: accessTokenExpiresAt?.getTime() ?? null,
        person: permission.person,
      };
    },
    catch: (cause) => cause,
  }).pipe(
    Effect.catch((cause) =>
      isRefusal(cause) ? Effect.succeed(null) : Effect.fail(cause),
    ),
  );
