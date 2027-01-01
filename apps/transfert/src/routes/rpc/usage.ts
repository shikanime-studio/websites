import { limitOf } from "@shikanime-studio/flags/server";
import { answerUsage } from "@shikanime-studio/sdk/usage-server";
import { createFileRoute } from "@tanstack/react-router";
import { ACCOUNTS_SITE, SITE } from "../../lib/config";
import { telemetry } from "../../lib/telemetry";
import { usesOf } from "../../lib/usage/uses";
import { openDatabase, flags as provider } from "../../platform";

/** What Accounts asks, to show people how much they use. */
export const Route = createFileRoute("/rpc/usage")({
  server: {
    handlers: {
      POST: ({ request }) =>
        answerUsage(request, {
          accountsSite: ACCOUNTS_SITE,
          site: SITE,
          telemetry,
          usesOf: (subject) =>
            usesOf(
              {
                db: openDatabase(),
                mostOf: (person, limit) => limitOf({ provider, person, limit }),
              },
              subject,
            ),
        }),
    },
  },
});
