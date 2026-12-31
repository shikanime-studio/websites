import type {
  CreditEntry,
  CreditReason,
} from "@shikanime-studio/accounts-sdk/own-credit";
import type { Meter } from "@shikanime-studio/accounts-sdk/prices";
import type { SQL } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import type { Schema as Tables } from "../../schema";
import type { CreditPolicy } from "../policy";
import {
  CreditReturned,
  NotEnoughCredit,
} from "@shikanime-studio/accounts-sdk/credit";
import { paymentEntryId } from "@shikanime-studio/accounts-sdk/own-credit";
import { costOf } from "@shikanime-studio/accounts-sdk/prices";
import { desc, eq, sql } from "drizzle-orm";
import { Clock, Effect, Schema } from "effect";
import { creditEntries } from "../../schema";

/**
 * The credit of people. A row is only ever added, each by one statement that
 * reads the last one: SQLite runs them one after the other, so two at the same
 * time never spend the same credit.
 */

/** D1, or the database of the tests. */
export type Db = BaseSQLiteDatabase<"async", unknown, Tables>;

/** Nothing was added for this payment, or not yet. */
export class UnknownPayment extends Schema.TaggedError<UnknownPayment>()(
  "UnknownPayment",
  {},
) {}

const ask = <A>(question: () => Promise<A>) => Effect.promise(question);

interface Row {
  readonly id: string;
  readonly person: string;
  readonly reason: CreditReason;
  readonly amount: SQL | number;
  readonly units?: number;
  readonly app?: string;
  readonly payment?: string;
  /** What has to hold, of `amount` and of `credit_left`, or nothing is added. */
  readonly when: SQL;
}

const always = sql`1 = 1`;
const covered = sql`credit_left + amount >= 0`;

/**
 * Adds a row after the last one of someone, and answers whether it did. It does
 * not when `when` does not hold, when there is one with this id, or when nobody
 * has this account.
 */
const addRow = Effect.fnUntraced(function* (db: Db, row: Row) {
  const now = Math.floor((yield* Clock.currentTimeMillis) / 1000);
  const added = yield* ask(() =>
    db
      .insert(creditEntries)
      .select(
        // In the order of the columns.
        sql`select ${row.id}, person, last_position + 1, ${row.reason},
          amount, credit_left + amount, ${row.units ?? null},
          ${row.app ?? null}, ${row.payment ?? null}, ${now}
        from (
          select user.id as person, cast(${row.amount} as integer) as amount,
            coalesce(last.position, 0) as last_position,
            coalesce(last.left_micros, 0) as credit_left
          from user left join (
            select position, left_micros from credit_entry
            where user_id = ${row.person} order by position desc limit 1
          ) as last on 1 = 1
          where user.id = ${row.person}
        ) where ${row.when}`,
      )
      .onConflictDoNothing()
      .returning({ id: creditEntries.id }),
  );
  return added.length > 0;
});

const findRow = (db: Db, id: string) =>
  Effect.map(
    ask(() =>
      db
        .select({ amount: creditEntries.amountMicros })
        .from(creditEntries)
        .where(eq(creditEntries.id, id)),
    ),
    ([row]) => row,
  );

/** What someone has left. */
export const leftOf = (db: Db, person: string): Effect.Effect<number> =>
  Effect.map(
    ask(() =>
      db
        .select({ left: creditEntries.leftMicros })
        .from(creditEntries)
        .where(eq(creditEntries.userId, person))
        .orderBy(desc(creditEntries.position))
        .limit(1),
    ),
    ([last]) => last?.left ?? 0,
  );

/** The latest of someone, the newest first. */
export const entriesOf = (
  db: Db,
  person: string,
  { mostShown }: Pick<CreditPolicy, "mostShown">,
): Effect.Effect<readonly CreditEntry[]> =>
  Effect.map(
    ask(() =>
      db
        .select({
          id: creditEntries.id,
          reason: creditEntries.reason,
          amountMicros: creditEntries.amountMicros,
          createdAt: creditEntries.createdAt,
        })
        .from(creditEntries)
        .where(eq(creditEntries.userId, person))
        .orderBy(desc(creditEntries.position))
        .limit(mostShown),
    ),
    (rows) =>
      rows.map(({ createdAt, ...entry }) => ({
        ...entry,
        at: createdAt.getTime(),
      })),
  );

interface Use {
  readonly app: string;
  readonly person: string;
  readonly key: string;
}

const idOf = ({ app, person, key }: Use) => `use/${app}/${person}/${key}`;
const idOfReturn = (use: string) => `returned/${use}`;

/**
 * Takes what `units` cost from someone, once for each key of an app, and says
 * what is left. Without enough credit nothing is taken.
 */
export const takeCredit = Effect.fnUntraced(function* (
  db: Db,
  { meter, units, ...use }: Use & { meter: Meter; units: number },
) {
  const { app, person } = use;
  const id = idOf(use);
  const costMicros = costOf(meter, units);
  const isTaken = yield* addRow(db, {
    ...{ id, person, app, units, reason: meter },
    amount: -costMicros,
    when: covered,
  });
  const leftMicros = yield* leftOf(db, person);
  if (isTaken) return { leftMicros };
  if (!(yield* findRow(db, id)))
    return yield* new NotEnoughCredit({ leftMicros, costMicros });
  if (yield* findRow(db, idOfReturn(id))) return yield* new CreditReturned();
  return { leftMicros };
});

/** Gives back what an app took under a key, once. Nothing, if it took nothing. */
export const returnCredit = Effect.fnUntraced(function* (db: Db, use: Use) {
  const { app, person } = use;
  const id = idOf(use);
  const taken = yield* findRow(db, id);
  if (!taken) return;
  yield* addRow(db, {
    ...{ id: idOfReturn(id), person, app, reason: "returned" },
    amount: -taken.amount,
    when: always,
  });
});

/** Adds what someone paid. Stripe can say so twice, and it counts once. */
export const addPayment = (
  db: Db,
  paid: {
    readonly session: string;
    readonly payment: string;
    readonly person: string;
    readonly micros: number;
  },
): Effect.Effect<boolean> =>
  addRow(db, {
    id: paymentEntryId(paid.session),
    person: paid.person,
    payment: paid.payment,
    reason: "added",
    amount: paid.micros,
    when: always,
  });

/**
 * Takes away what was paid back of a payment. Stripe says how much that is in
 * all, so only what is new of it counts, in whatever order it comes. What they
 * have can then be below zero, if it was used already. Stripe can also say it
 * before it says that there was a payment: then it fails.
 */
export const refundPayment = Effect.fnUntraced(function* (
  db: Db,
  {
    payment,
    refundedMicros,
  }: { readonly payment: string; readonly refundedMicros: number },
) {
  const [paid] = yield* ask(() =>
    db
      .select({ person: creditEntries.userId })
      .from(creditEntries)
      .where(
        sql`${creditEntries.stripePaymentId} = ${payment}
          and ${creditEntries.reason} = 'added'`,
      ),
  );
  if (!paid) return yield* new UnknownPayment();
  return yield* addRow(db, {
    id: `refund/${payment}/${String(refundedMicros)}`,
    person: paid.person,
    payment,
    reason: "refunded",
    amount: sql`(select -${refundedMicros} - coalesce(sum(amount_micros), 0)
      from credit_entry
      where stripe_payment_id = ${payment} and reason = 'refunded')`,
    when: sql`amount < 0`,
  });
});
