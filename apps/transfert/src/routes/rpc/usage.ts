import { limitOf } from "@shikanime-studio/flags/server";
import { answerUsage } from "@shikanime-studio/sdk/usage-server";
import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { ACCOUNTS_SITE, SITE } from "../../lib/config";
import { createD1Database } from "../../lib/db";
import { hosting } from "../../lib/drive/drive-request";
import { telemetry } from "../../lib/telemetry";
import { usesOf } from "../../lib/usage/uses";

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
                db: createD1Database(),
                bucket: env.BUCKET,
                ...hosting(),
                mostOf: (person, limit) =>
                  limitOf({ binding: env.FLAGS, person, limit }),
              },
              subject,
            ),
        }),
    },
  },
});
