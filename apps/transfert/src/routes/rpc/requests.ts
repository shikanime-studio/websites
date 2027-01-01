import { addressOf } from "@shikanime-studio/foundation/limits/address";
import { createFileRoute } from "@tanstack/react-router";
import { Effect } from "effect";
import { identity } from "../../lib/auth";
import { decided } from "../../lib/decided";
import { sendingRules } from "../../lib/plan-limits";
import { requestPolicy } from "../../lib/policy";
import { answerRequests } from "../../lib/requests/requests-server";
import { authSecret } from "../../lib/secrets";
import { tell } from "../../lib/tell";
import { workerStores } from "../../lib/worker-stores";

/** What the pages ask about requests for files. */
export const Route = createFileRoute("/rpc/requests")({
  server: {
    handlers: {
      POST: ({ request }) =>
        answerRequests(request, {
          ...workerStores(),
          identity: identity.layer,
          secret: Effect.runSync(authSecret),
          address: addressOf(request.headers),
          tell,
          ...sendingRules,
          ...Effect.runSync(decided(requestPolicy)),
        }),
    },
  },
});
