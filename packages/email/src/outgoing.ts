import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { and, eq, gte, lt, sql } from "drizzle-orm";
import { Clock, Duration, Effect, Schema } from "effect";
import { sentEmails } from "./tables";
import { usualKeptFor } from "./usual";

type Db = Pick<
  BaseSQLiteDatabase<"async", unknown, Record<string, unknown>>,
  "delete" | "insert" | "select"
>;

/** It was sent before, or is being sent now. */
export class AlreadySent extends Schema.TaggedError<AlreadySent>()(
  "AlreadySent",
  {},
) {}

/** So many counted for them in a day that this one has to wait. */
export class TooMany extends Schema.TaggedError<TooMany>()("TooMany", {}) {}

/** The database did not answer, so nothing was sent. */
export class Unknown extends Schema.TaggedError<Unknown>()("Unknown", {}) {}

export interface Once {
  /** What it is about and who gets it. The same key is never sent twice. */
  readonly key: string;
  /** Whose email it is, by their id in Accounts. */
  readonly person: string;
  /** How many may count for them in 24 hours. */
  readonly most: number;
  /** For how long a key is known: a day or more, as `most` counts them. */
  readonly keptFor?: Duration.Input;
}

const Day = Duration.toMillis(Duration.days(1));

const attempt = <A>(ask: () => Promise<A>) =>
  Effect.tryPromise(ask).pipe(
    Effect.tapError((error) => Effect.logError("Outgoing email:", error)),
    Effect.mapError(() => new Unknown()),
  );

const idOf = (key: string) =>
  Effect.map(
    Effect.promise(() =>
      crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)),
    ),
    (hash) =>
      Array.from(new Uint8Array(hash), (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join(""),
  );

/**
 * Sends an email, unless it was sent before or too many were. To look and to
 * count is one statement, so calls at the same time don't get past it together.
 * When `send` fails or is stopped, it can be tried again.
 */
export const once = Effect.fn("Outgoing.once")(function* <A, E, R>(
  db: Db,
  { key, person, most, keptFor = usualKeptFor }: Once,
  send: Effect.Effect<A, E, R>,
) {
  const id = yield* idOf(key);
  const now = yield* Clock.currentTimeMillis;
  const since = new Date(now - Day);
  const longAgo = new Date(now - Duration.toMillis(keptFor));
  yield* attempt(() =>
    db.delete(sentEmails).where(lt(sentEmails.sentAt, longAgo)),
  );
  const sentLately = and(
    eq(sentEmails.accountId, person),
    gte(sentEmails.sentAt, since),
  );
  const take = attempt(() =>
    db
      .insert(sentEmails)
      .select(
        sql`select ${id}, ${person}, ${Math.floor(now / 1000)}
          where (select count(*) from ${sentEmails} where ${sentLately}) < ${most}`,
      )
      .onConflictDoNothing()
      .returning({ id: sentEmails.id }),
  );
  const letGo = attempt(() =>
    db.delete(sentEmails).where(eq(sentEmails.id, id)),
  ).pipe(Effect.ignore);
  return yield* Effect.uninterruptibleMask((restore) =>
    Effect.gen(function* () {
      const taken = yield* take;
      if (taken.length === 0) {
        const known = yield* attempt(() =>
          db
            .select({ id: sentEmails.id })
            .from(sentEmails)
            .where(eq(sentEmails.id, id)),
        );
        return yield* known.length > 0 ? new AlreadySent() : new TooMany();
      }
      return yield* restore(send).pipe(Effect.onError(() => letGo));
    }),
  );
});
