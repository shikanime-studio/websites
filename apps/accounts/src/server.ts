import { limitApi } from "@shikanime-studio/foundation/limits/api-limit";
import { bySession, byToken } from "@shikanime-studio/foundation/limits/askers";
import start from "@tanstack/react-start/server-entry";
import { env } from "cloudflare:workers";
import { createAuth } from "./lib/auth";
import { SITE } from "./lib/config";
import { authSecret } from "./lib/secrets";
import { telemetry } from "./lib/telemetry";

const limit = {
  site: SITE,
  askers: [
    bySession({ site: SITE, secret: authSecret }),
    byToken({
      accountsSite: SITE,
      site: SITE,
      // A deployed Worker can't reach itself through its own address.
      keys: () => createAuth().api.getJwks(),
    }),
  ],
  people: env.PEOPLE_PACE,
  addresses: env.ADDRESS_PACE,
  telemetry,
};

/** Where every request to this app comes in. */
export default {
  fetch: (request) => limitApi(limit, request, () => start.fetch(request)),
} satisfies ExportedHandler<Env>;
