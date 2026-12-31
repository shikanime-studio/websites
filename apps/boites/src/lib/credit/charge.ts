import type { Store } from "../store";
import { Credit } from "@shikanime-studio/accounts-sdk/credit";
import { desc, gt } from "drizzle-orm";
import { Clock, Effect } from "effect";
import { people } from "../../schema";
import { attempt } from "../attempt";

/** A Worker of the free plan can ask others 50 things each time it runs. */
const Most = 20;

/** Who may keep more than is free, those with the most first. */
const listLargest = ({ db }: Store) =>
  attempt(() =>
    db
      .select({ person: people.id, used: people.usedBytes })
      .from(people)
      .where(gt(people.usedBytes, 0))
      .orderBy(desc(people.usedBytes))
      .limit(Most),
  );

/** Takes a day of what someone keeps past what is free. Says whether it did. */
const chargeOne = Effect.fnUntraced(function* (
  { quotaOf }: Store,
  { person, used }: { readonly person: string; readonly used: number },
  day: string,
) {
  const units = used - (yield* quotaOf(person));
  if (units <= 0) return false;
  const credit = yield* Credit;
  const key = `room/${day}`;
  yield* credit.take({ person, meter: "storage", units, key });
  return true;
});

/**
 * Once a day: takes from the credit of people what their files past the free
 * part cost for that day, and answers how many paid. Without enough credit
 * nothing is taken or deleted, and they can only add files again once they have
 * room. Running it twice in a day takes once.
 */
export const chargeRoom = Effect.fnUntraced(function* (store: Store) {
  const now = new Date(yield* Clock.currentTimeMillis);
  const day = now.toISOString().slice(0, 10);
  const all = yield* listLargest(store);
  const paid = yield* Effect.forEach(all, (one) =>
    chargeOne(store, one, day).pipe(
      Effect.catchTag(
        ["CreditClosed", "CreditReturned", "NotEnoughCredit"],
        () => Effect.succeed(false),
      ),
      // One that can't be asked for should not keep the others from paying.
      Effect.catchTag(["AppAway", "Unavailable"], (error) =>
        Effect.as(Effect.logError("A day was not paid:", error), false),
      ),
    ),
  );
  return paid.filter(Boolean).length;
});
