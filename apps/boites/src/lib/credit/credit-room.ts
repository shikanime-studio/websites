import type { StorePolicy } from "../policy";
import { Credit } from "@shikanime-studio/accounts-sdk/credit";
import { prices } from "@shikanime-studio/accounts-sdk/prices";
import { Duration, Effect } from "effect";

type Lasting = Pick<StorePolicy, "creditLasts">;

/** The bytes that some credit keeps for as long as it has to last. */
export const bytesFor = (
  leftMicros: number,
  { creditLasts }: Lasting,
): number => {
  const { units, micros } = prices.storage;
  const aDay = Math.floor(
    Math.max(0, leftMicros) / Duration.toDays(creditLasts),
  );
  return Math.floor((aDay * units) / micros);
};

/**
 * The bytes that someone can keep past what is free, with the credit they have
 * in Accounts. None when paying is not open to them, or Accounts is away.
 */
export const creditRoomOf = Effect.fnUntraced(function* (
  person: string,
  lasting: Lasting,
) {
  const credit = yield* Credit;
  return yield* credit.of(person).pipe(
    Effect.map(({ leftMicros }) => bytesFor(leftMicros, lasting)),
    Effect.catchTags({
      CreditClosed: () => Effect.succeed(0),
      AppAway: (error) =>
        Effect.as(Effect.logWarning("Credit can't be read:", error), 0),
    }),
  );
});
