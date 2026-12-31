import type { AddedEuros } from "@shikanime-studio/accounts-sdk/own-credit";
import type { Config } from "effect";
import type { CreditPolicy } from "../policy";
import {
  CheckoutSchema,
  PaymentsAway,
} from "@shikanime-studio/accounts-sdk/own-credit";
import { Effect, Redacted, Schema } from "effect";
import { FetchHttpClient } from "effect/http";
import { purpose } from "./stripe-event";

/** The version of Stripe's API that this was written for. */
const version = "2025-09-30.clover";
const address = "https://api.stripe.com/v1/checkout/sessions";

/** A key for real money does nothing here: only the test mode is open. */
const testKey = /^(?:sk|rk)_test_/;

export interface Payment extends Pick<CreditPolicy, "stripePatience"> {
  /** Their id in Accounts. Stripe learns nothing else about them from us. */
  readonly person: string;
  readonly euros: AddedEuros;
  /** Where Accounts is, to come back to. */
  readonly site: string;
}

const formOf = ({ person, euros, site }: Payment) => {
  const page = `${site}/settings/usage`;
  return new URLSearchParams({
    mode: "payment",
    client_reference_id: person,
    "metadata[purpose]": purpose,
    // For what Stripe says of the payment itself, such as a refund.
    "payment_intent_data[metadata][purpose]": purpose,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "eur",
    "line_items[0][price_data][unit_amount]": String(euros * 100),
    "line_items[0][price_data][product_data][name]": "Shikanime Studio credit",
    // Stripe puts the id of the session in the place of the braces.
    success_url: `${page}?paid={CHECKOUT_SESSION_ID}`,
    cancel_url: page,
  });
};

const away = (cause: unknown) =>
  Effect.logError("Stripe started no payment:", cause).pipe(
    Effect.andThen(Effect.fail(new PaymentsAway())),
  );

/** Starts a payment at Stripe, and says where it is taken. */
export const startPayment = (
  key: Effect.Effect<Redacted.Redacted, Config.ConfigError>,
  payment: Payment,
) =>
  Effect.gen(function* () {
    const send = yield* FetchHttpClient.Fetch;
    const secret = Redacted.value(yield* key);
    if (!testKey.test(secret))
      return yield* Effect.fail("The key is not one of Stripe's test mode");
    const response = yield* Effect.tryPromise((signal) =>
      send(address, {
        method: "POST",
        headers: {
          authorization: `Bearer ${secret}`,
          "stripe-version": version,
        },
        body: formOf(payment),
        signal,
      }),
    );
    if (!response.ok)
      return yield* Effect.fail(`Stripe answered ${String(response.status)}`);
    const answer = yield* Effect.tryPromise((): Promise<unknown> =>
      response.json(),
    );
    return yield* Schema.decodeUnknownEffect(CheckoutSchema)(answer);
  }).pipe(Effect.timeout(payment.stripePatience), Effect.catch(away));
