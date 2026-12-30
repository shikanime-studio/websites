import { callersOf } from "@shikanime-studio/sdk/caller";
import { createFileRoute } from "@tanstack/react-router";
import { ACCOUNTS_SITE, SITE } from "../../lib/config";
import { createD1Database } from "../../lib/db";
import { answerSorties } from "../../lib/subject/sorties-server";

const callerOf = callersOf({
  accountsSite: ACCOUNTS_SITE,
  access: "sorties",
  site: SITE,
});

/** What the other apps of the studio ask, for someone who allowed them to. */
export const Route = createFileRoute("/rpc/sorties")({
  server: {
    handlers: {
      POST: ({ request }) =>
        answerSorties(request, { db: createD1Database(), callerOf }),
    },
  },
});
