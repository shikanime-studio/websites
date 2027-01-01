import { profilesIn } from "@shikanime-studio/foundation/auth/person";
import { callersOf } from "@shikanime-studio/sdk/caller";
import { createFileRoute } from "@tanstack/react-router";
import { ACCOUNTS_SITE, PAGE_POLICY, SITE } from "../../lib/config";
import { answerPlans } from "../../lib/sortie/plans-server";
import { services } from "../../rpc/server";

const callerOf = callersOf({
  accountsSite: ACCOUNTS_SITE,
  access: "sorties-plan",
  site: SITE,
});

/** Where another app plans a sortie for someone who allowed it. */
export const Route = createFileRoute("/rpc/plans")({
  server: {
    handlers: {
      POST: ({ request }) =>
        answerPlans(request, {
          callerOf,
          profileOf: profilesIn(ACCOUNTS_SITE),
          services,
          policy: PAGE_POLICY,
        }),
    },
  },
});
