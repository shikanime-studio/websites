import type { Writer } from "../lib/tickets/tickets";
import { introducedTo } from "@shikanime-studio/accounts-sdk/introduced";
import { isTooFast } from "@shikanime-studio/flags/pace";
import { ipAddress } from "@shikanime-studio/foundation/limits/address";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import { Settings } from "@shikanime-studio/std";
import {
  FeedbackRpcs,
  SenderUnknown,
} from "@shikanime-studio/support-sdk/feedback";
import { getIP } from "better-auth/api";
import { env, waitUntil } from "cloudflare:workers";
import { Clock, Effect, Layer } from "effect";
import { accountsLayer } from "../lib/accounts";
import { identity } from "../lib/auth";
import { ACCOUNTS_SITE, SITE } from "../lib/config";
import { createD1Database } from "../lib/db";
import { ticketPolicy } from "../lib/policy";
import { telemetry } from "../lib/telemetry";
import { accountsIdOf } from "../lib/tickets/helpers";
import { openTicket } from "../lib/tickets/tickets";
import { tellOfTicket } from "../lib/tickets/told";
import { accounts } from "../schema";

const decided = Settings.decided(env);
const introduced = introducedTo({ accountsSite: ACCOUNTS_SITE, site: SITE });

/**
 * Who sends this: whom Accounts introduced, from the page of another app, or
 * who is signed in here. Null for anyone else.
 */
const accountOf = Effect.fn("accountOf")(
  function* (headers: Headers) {
    if (headers.has("authorization")) {
      const person = yield* introduced(headers);
      // The page meant to say who it is, so it is no stranger's.
      if (person === null) return yield* new SenderUnknown();
      return { id: person.subject, name: person.name };
    }
    // Nobody is signed in without one, and pages of other apps send none.
    if (!headers.has("cookie")) return null;
    const user = yield* Effect.promise(() => identity.userOf(headers));
    if (user === null) return null;
    const id = yield* accountsIdOf(createD1Database(), accounts, user.id);
    return id === null ? null : { id, name: user.name };
  },
  Effect.catchTag("AppAway", (error) =>
    Effect.logWarning("Accounts did not say who wrote", error).pipe(
      Effect.andThen(Effect.fail(new SenderUnknown())),
    ),
  ),
);

const handlers = FeedbackRpcs.toLayer({
  sendFeedback: ({ app, message, replyEmail }, { headers: sent }) =>
    Effect.gen(function* () {
      const headers = new Headers(Object.entries(sent));
      const address = getIP(headers, { advanced: { ipAddress } });
      // One address could otherwise use up the day of everyone.
      if (address !== null && (yield* isTooFast(env.FEEDBACK_PACE, address))) {
        return yield* new TooFast();
      }
      const account = yield* accountOf(headers);
      const writer: Writer = account
        ? { _tag: "Account", ...account }
        : { _tag: "Stranger", replyEmail };
      const now = new Date(yield* Clock.currentTimeMillis);
      const written = { app, message, writer };
      const id = yield* openTicket(createD1Database(), written, {
        ...(yield* decided(ticketPolicy)),
        now,
      });
      // Who wrote it does not wait until the studio hears of it.
      waitUntil(
        Effect.runPromise(
          tellOfTicket(written).pipe(
            Effect.provide(Layer.merge(accountsLayer, telemetry)),
          ),
        ),
      );
      return account ? id : null;
    }),
});

/** Answers what the page of any app sends, for whoever is there. */
export const handleFeedback = (request: Request): Promise<Response> =>
  answerRpc(FeedbackRpcs, Layer.merge(handlers, telemetry), request);
