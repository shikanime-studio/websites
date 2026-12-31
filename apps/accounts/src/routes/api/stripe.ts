import { createFileRoute } from "@tanstack/react-router";
import { Effect } from "effect";
import { answerStripe } from "../../lib/credit/webhook";
import { createD1Database } from "../../lib/db";
import { stripeWebhookSecret } from "../../lib/secrets";
import { telemetry } from "../../lib/telemetry";

/** What Stripe tells of payments, which says by its signature who it is. */
export const Route = createFileRoute("/api/stripe")({
  server: {
    handlers: {
      POST: ({ request }) =>
        Effect.runPromise(
          answerStripe(request, {
            db: createD1Database(),
            secret: stripeWebhookSecret,
          }).pipe(Effect.provide(telemetry)),
        ),
    },
  },
});
