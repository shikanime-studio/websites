import { isTooFast } from "@shikanime-studio/flags/pace";
import { ipAddress } from "@shikanime-studio/foundation/limits/address";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import { FeedbackRpcs } from "@shikanime-studio/support-sdk/feedback";
import { getIP } from "better-auth/api";
import { env, waitUntil } from "cloudflare:workers";
import { Clock, Effect, Layer } from "effect";
import { accountsLayer } from "../lib/accounts";
import { createD1Database } from "../lib/db";
import { keepFeedback } from "../lib/feedback/feedback";
import { tellAdmins } from "../lib/feedback/told";
import { telemetry } from "../lib/telemetry";

const handlers = FeedbackRpcs.toLayer({
  sendFeedback: (written, { headers }) =>
    Effect.gen(function* () {
      const address = getIP(new Headers(Object.entries(headers)), {
        advanced: { ipAddress },
      });
      // One address could otherwise use up the day of everyone.
      if (address !== null && (yield* isTooFast(env.FEEDBACK_PACE, address))) {
        return yield* new TooFast();
      }
      const now = new Date(yield* Clock.currentTimeMillis);
      yield* keepFeedback(createD1Database(), written, now);
      // Who wrote it does not wait until the studio hears of it.
      waitUntil(
        Effect.runPromise(
          tellAdmins(written).pipe(
            Effect.provide(Layer.merge(accountsLayer, telemetry)),
          ),
        ),
      );
    }),
});

/** Answers what the page of any app sends, for whoever is there. */
export const handleFeedback = (request: Request): Promise<Response> =>
  answerRpc(FeedbackRpcs, Layer.merge(handlers, telemetry), request);
