import type { ToldNews } from "@shikanime-studio/accounts-sdk/news";
import type { AccountsClient } from "@shikanime-studio/sdk/accounts-client";
import type {
  BaseSQLiteDatabase,
  SQLiteColumn,
  SQLiteTable,
} from "drizzle-orm/sqlite-core";
import * as Newsroom from "@shikanime-studio/accounts-sdk/newsroom";
import { and, eq, inArray } from "drizzle-orm";
import { Array, Effect, Layer, Schema } from "effect";

/** The part of an app's database that says who someone is in Accounts. */
export type LinkedAccounts = SQLiteTable & {
  readonly userId: SQLiteColumn;
  readonly accountId: SQLiteColumn;
  readonly providerId: SQLiteColumn;
};

/** The part of a database that reads them. */
export type ReadingDb = Pick<
  BaseSQLiteDatabase<"async", unknown, Record<string, unknown>>,
  "select"
>;

const readIds = Schema.decodeUnknownSync(
  Schema.Array(Schema.Struct({ id: Schema.NonEmptyString })),
);

/** The people of an app, as Accounts knows them. Who never came by it is not. */
export async function accountsIdsOf(
  db: ReadingDb,
  accounts: LinkedAccounts,
  userIds: readonly string[],
): Promise<string[]> {
  const found: string[] = [];
  // D1 takes 100 values in a statement.
  for (const some of Array.chunksOf(Array.dedupe(userIds), 90)) {
    const rows = await db
      .select({ id: accounts.accountId })
      .from(accounts)
      .where(
        and(
          eq(accounts.providerId, "accounts"),
          inArray(accounts.userId, some),
        ),
      );
    found.push(...readIds(rows).map(({ id }) => id));
  }
  return found;
}

/**
 * Tells people of an app something, by their ids in that app. The answer to
 * the request does not wait for it, which `waitUntil` of the Worker allows.
 */
export function newsTeller({
  accounts,
  connect,
  table,
  waitUntil,
  telemetry = Layer.empty,
}: {
  accounts: AccountsClient;
  /** Called each time, as a Worker has its database only during a request. */
  connect: () => ReadingDb;
  table: LinkedAccounts;
  waitUntil: (work: Promise<unknown>) => void;
  /** Where the log goes when nobody could be told. */
  telemetry?: Layer.Layer<never>;
}) {
  const newsroom = Newsroom.layer(accounts);
  return (userIds: readonly string[], news: ToldNews): void => {
    if (userIds.length === 0) return;
    waitUntil(
      Effect.runPromise(
        Effect.tryPromise(() => accountsIdsOf(connect(), table, userIds)).pipe(
          Effect.flatMap((ids) =>
            Effect.flatMap(Newsroom.Newsroom, ({ tell }) => tell(ids, news)),
          ),
          Effect.provide(newsroom),
          Effect.catchCause((cause) =>
            Effect.logWarning("Nobody was told", news.key, cause),
          ),
          Effect.provide(telemetry),
        ),
      ),
    );
  };
}
