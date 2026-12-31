import { Credit } from "@shikanime-studio/accounts-sdk/credit";
import { prices } from "@shikanime-studio/accounts-sdk/prices";
import { Effect } from "effect";

/** Credit has to last this long, so that files don't outlive it in a day. */
export const DaysAhead = 30;

/** The bytes that some credit keeps for that long. */
export const bytesFor = (leftMicros: number): number => {
  const { units, micros } = prices.storage;
  const aDay = Math.floor(Math.max(0, leftMicros) / DaysAhead);
  return Math.floor((aDay * units) / micros);
};

/**
 * The bytes that someone can keep past what is free, with the credit they have
 * in Accounts. None when paying is not open to them, or Accounts is away.
 */
export const creditRoomOf = Effect.fnUntraced(function* (person: string) {
  const credit = yield* Credit;
  return yield* credit.of(person).pipe(
    Effect.map(({ leftMicros }) => bytesFor(leftMicros)),
    Effect.catchTags({
      CreditClosed: () => Effect.succeed(0),
      AppAway: (error) =>
        Effect.as(Effect.logWarning("Credit can't be read:", error), 0),
    }),
  );
});
