import { answerPlanning } from "@shikanime-studio/foundation/planning/server";
import { layer as plansIn } from "@shikanime-studio/sorties-sdk/plans";
import { createFileRoute } from "@tanstack/react-router";
import { createAuth, identity } from "../../lib/auth";
import { SORTIES_SITE } from "../../lib/config";
import { openDatabase } from "../../platform";
import { accounts } from "../../schema";

/** Lets a page of Reiya plan a sortie for who reads it. */
export const Route = createFileRoute("/rpc/plans")({
  server: {
    handlers: {
      POST: ({ request }) =>
        answerPlanning(request, {
          identity: identity.layer,
          plans: plansIn({ site: SORTIES_SITE }),
          auth: createAuth,
          db: openDatabase,
          accounts,
        }),
    },
  },
});
