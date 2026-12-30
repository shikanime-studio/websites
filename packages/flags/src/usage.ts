import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import type { LimitName } from "./plans";
import { and, eq, lt, sql } from "drizzle-orm";
import {
  integer,
  primaryKey,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";
import { Clock, Effect, Schema } from "effect";

/**
 * What people used today of what their plan counts by day. An app that has such
 * a limit exports this table from its `src/schema.ts`.
 */
export const usages = sqliteTable(
  "usage",
  {
    /** The person in Accounts, so that a service without people has it too. */
    accountId: text("account_id").notNull(),
    limitName: text("limit_name").notNull(),
    /** The day in UTC, when it starts again for everyone. */
    usedOn: text("used_on").notNull(),
    used: integer("used").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.accountId, table.limitName, table.usedOn] }),
  ],
);

type Db = Pick<
  BaseSQLiteDatabase<"async", unknown, Record<string, unknown>>,
  "select" | "insert" | "delete"
>;

/** So many were used today that there are none left until tomorrow. */
export class UsedUp extends Schema.TaggedError<UsedUp>()("UsedUp", {
  limit: Schema.String,
}) {}

/** The database did not answer, so nobody knows what was used. */
export class UsageUnknown extends Schema.TaggedError<UsageUnknown>()(
  "UsageUnknown",
  {},
) {}

interface Counted {
  /** Their id in Accounts. */
  readonly person: string;
  readonly limit: LimitName;
}

const today = Effect.map(Clock.currentTimeMillis, (now) =>
  new Date(now).toISOString().slice(0, 10),
);

const attempt = <A>(ask: () => Promise<A>) =>
  Effect.tryPromise(ask).pipe(
    Effect.tapError((error) => Effect.logError("The usage:", error)),
    Effect.mapError(() => new UsageUnknown()),
  );

const countOf = ({ person, limit }: Counted) =>
  and(eq(usages.accountId, person), eq(usages.limitName, limit));

/** What someone used of a limit today. */
export const usedToday = Effect.fnUntraced(function* (db: Db, asked: Counted) {
  const usedOn = yield* today;
  const [row] = yield* attempt(() =>
    db
      .select({ used: usages.used })
      .from(usages)
      .where(and(countOf(asked), eq(usages.usedOn, usedOn))),
  );
  return row?.used ?? 0;
});

/**
 * Counts one more use, and answers how many there were today with it. It fails
 * with `UsedUp` when `most` were there already. It is one statement, so
 * requests at the same time never get past the limit together.
 */
export const takeUse = Effect.fnUntraced(function* (
  db: Db,
  { most, ...asked }: Counted & { readonly most: number },
) {
  const { person, limit } = asked;
  if (most < 1) return yield* new UsedUp({ limit });
  const usedOn = yield* today;
  const [row] = yield* attempt(() =>
    db
      .insert(usages)
      .values({ accountId: person, limitName: limit, usedOn, used: 1 })
      .onConflictDoUpdate({
        target: [usages.accountId, usages.limitName, usages.usedOn],
        set: { used: sql`${usages.used} + 1` },
        setWhere: lt(usages.used, most),
      })
      .returning({ used: usages.used }),
  );
  if (!row) return yield* new UsedUp({ limit });
  // The first of a day clears those before: nobody needs to know them. It is
  // counted already, so a failure here is no reason to refuse.
  if (row.used === 1) {
    yield* Effect.ignore(
      attempt(() =>
        db.delete(usages).where(and(countOf(asked), lt(usages.usedOn, usedOn))),
      ),
    );
  }
  return row.used;
});
