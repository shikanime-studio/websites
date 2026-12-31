import { layer as filesIn } from "@shikanime-studio/sorties-sdk/files";
import { createFileRoute } from "@tanstack/react-router";
import { createAuth, identity } from "../../lib/auth";
import { SORTIES_SITE } from "../../lib/config";
import { createD1Database } from "../../lib/db";
import { answerSorties } from "../../lib/sorties/server";
import { accounts } from "../../schema";

/** Lets a page of Fade send photos to the sorties that someone is on. */
export const Route = createFileRoute("/rpc/sorties")({
  server: {
    handlers: {
      POST: ({ request }) =>
        answerSorties(request, {
          identity: identity.layer,
          files: filesIn({ site: SORTIES_SITE }),
          auth: createAuth,
          db: createD1Database,
          accounts,
        }),
    },
  },
});
