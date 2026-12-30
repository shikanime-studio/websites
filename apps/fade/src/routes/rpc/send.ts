import {
  answerBack,
  answerSend,
} from "@shikanime-studio/foundation/sending/server";
import { createFileRoute } from "@tanstack/react-router";
import { createAuth, identity } from "../../lib/auth";
import { TRANSFERT_SITE } from "../../lib/config";
import { createD1Database } from "../../lib/db";
import { accounts } from "../../schema";

/** Sends photos with Transfert, for who allowed Fade to. */
export const Route = createFileRoute("/rpc/send")({
  server: {
    handlers: {
      GET: ({ request }) => answerBack(request),
      POST: ({ request }) =>
        answerSend(request, {
          site: TRANSFERT_SITE,
          identity: identity.layer,
          auth: createAuth,
          db: createD1Database,
          accounts,
        }),
    },
  },
});
