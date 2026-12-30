import { createFileRoute } from "@tanstack/react-router";
import { createAuth, identity } from "../../lib/auth";
import { answerBoitesAccess } from "../../lib/boites/server";
import { createD1Database } from "../../lib/db";
import { accounts } from "../../schema";

/** Lets a page of Fade reach the files that someone keeps in Boites. */
export const Route = createFileRoute("/rpc/boites")({
  server: {
    handlers: {
      POST: ({ request }) =>
        answerBoitesAccess(request, {
          identity: identity.layer,
          auth: createAuth,
          db: createD1Database,
          accounts,
        }),
    },
  },
});
