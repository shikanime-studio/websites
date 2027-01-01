import { profilesIn } from "@shikanime-studio/foundation/auth/person";
import { Database } from "@shikanime-studio/platform";
import { callersOf } from "@shikanime-studio/sdk/caller";
import { Settings } from "@shikanime-studio/std";
import { createFileRoute } from "@tanstack/react-router";
import { Effect, Layer } from "effect";
import { ACCOUNTS_SITE, SITE, SORTIES_SITE } from "../../lib/config";
import { answerSortieLinks } from "../../lib/links/sorties-server";
import { pagePolicy } from "../../lib/policy";
import { services } from "../../lib/services";
import { telemetry } from "../../lib/telemetry";
import { openDatabase, told } from "../../platform";

const callerOf = callersOf({
  accountsSite: ACCOUNTS_SITE,
  access: "links-sorties",
  site: SITE,
});

/** Where another app shows a sortie on the page of someone who allowed it. */
export const Route = createFileRoute("/rpc/sorties")({
  server: {
    handlers: {
      POST: ({ request }) =>
        answerSortieLinks(request, {
          callerOf,
          profileOf: profilesIn(ACCOUNTS_SITE),
          services: Layer.mergeAll(
            services,
            Layer.sync(Database.Database, openDatabase),
            telemetry,
          ),
          policy: Effect.runSync(Settings.decided(told)(pagePolicy)),
          site: SORTIES_SITE,
        }),
    },
  },
});
