import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { Effect } from "effect";
import { identity } from "../../lib/auth";
import { createD1Database } from "../../lib/db";
import { sendingRules } from "../../lib/plan-limits";
import { answerRequests } from "../../lib/requests/requests-server";
import { authSecret } from "../../lib/secrets";
import { tell } from "../../lib/tell";

/** What the pages ask about requests for files. */
export const Route = createFileRoute("/rpc/requests")({
  server: {
    handlers: {
      POST: ({ request }) =>
        answerRequests(request, {
          db: createD1Database(),
          bucket: env.BUCKET,
          identity: identity.layer,
          secret: Effect.runSync(authSecret),
          address: request.headers.get("cf-connecting-ip") ?? "",
          tell,
          ...sendingRules,
        }),
    },
  },
});
