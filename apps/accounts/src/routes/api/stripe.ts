import { createFileRoute } from "@tanstack/react-router";
import { Effect } from "effect";
import { answerStripe } from "../../lib/credit/webhook";
import { decided } from "../../lib/decided";
import { creditPolicy } from "../../lib/policy";
import { stripeWebhookSecret } from "../../lib/secrets";
import { telemetry } from "../../lib/telemetry";
import { openDatabase } from "../../platform";

/** What Stripe tells of payments, which says by its signature who it is. */
export const Route = createFileRoute("/api/stripe")({
  server: {
    handlers: {
      POST: ({ request }) =>
        Effect.runPromise(
          Effect.flatMap(decided(creditPolicy), (policy) =>
            answerStripe(request, {
              ...policy,
              db: openDatabase(),
              secret: stripeWebhookSecret,
            }),
          ).pipe(Effect.provide(telemetry)),
        ),
    },
  },
});
