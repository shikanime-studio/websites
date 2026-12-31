import type { Database } from "@shikanime-studio/platform";
import type { Config, Redacted } from "effect";
import type { CreditPolicy } from "../policy";
import type { StripeEvent } from "./stripe-event";
import { microsPerEuro } from "@shikanime-studio/accounts-sdk/prices";
import { Effect, Match } from "effect";
import { addPayment, refundPayment } from "./ledger";
import { readEvent } from "./stripe-event";

const microsOf = (cents: number) => (cents * microsPerEuro) / 100;

/** Changes the credit as Stripe says. What it said before changes nothing. */
const apply = (db: Database.Db) =>
  Match.typeTags<StripeEvent>()({
    Paid: ({ cents, ...paid }) =>
      addPayment(db, { ...paid, micros: microsOf(cents) }),
    Refunded: ({ payment, cents, isForCredit }) =>
      refundPayment(db, { payment, refundedMicros: microsOf(cents) }).pipe(
        // Of something else that the account sells.
        Effect.catchIf(
          () => !isForCredit,
          () => Effect.succeed(false),
        ),
      ),
    Other: () => Effect.succeed(false),
  });

const answer = (status: number) => new Response(null, { status });

export interface StripeOptions extends Pick<CreditPolicy, "stripeClocksApart"> {
  readonly db: Database.Db;
  readonly secret: Effect.Effect<Redacted.Redacted, Config.ConfigError>;
}

/**
 * Answers Stripe. It sends again what is not answered with a 2xx, for three
 * days, so what this app can't read is not lost while it is mended.
 */
export const answerStripe = (
  request: Request,
  { db, secret, stripeClocksApart }: StripeOptions,
): Effect.Effect<Response> =>
  Effect.gen(function* () {
    const body = yield* Effect.promise(() => request.text());
    const signature = request.headers.get("stripe-signature");
    const event = yield* readEvent(
      { body, signature },
      { secret: yield* secret, stripeClocksApart },
    );
    yield* apply(db)(event);
    return answer(204);
  }).pipe(
    Effect.catchTags({
      NotFromStripe: () => Effect.succeed(answer(400)),
      UnknownEvent: (error) =>
        Effect.logError("Stripe said something unknown:", error).pipe(
          Effect.as(answer(422)),
        ),
      // Stripe says things in any order, so it has to say this again later.
      UnknownPayment: () =>
        Effect.logWarning("A refund came before its payment").pipe(
          Effect.as(answer(409)),
        ),
      ConfigError: (error) =>
        Effect.logError("There is no secret of Stripe:", error).pipe(
          Effect.as(answer(503)),
        ),
    }),
  );
