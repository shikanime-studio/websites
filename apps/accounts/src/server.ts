import { limitApi } from "@shikanime-studio/foundation/limits/api-limit";
import { bySession, byToken } from "@shikanime-studio/foundation/limits/askers";
import start from "@tanstack/react-start/server-entry";
import { createAuth } from "./lib/auth";
import { SITE } from "./lib/config";
import { authSecret } from "./lib/secrets";
import { telemetry } from "./lib/telemetry";
import { paces } from "./platform";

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
  people: paces.people,
  addresses: paces.addresses,
  telemetry,
};

/** Where every request to this app comes in. */
export default {
  fetch: (request) => limitApi(limit, request, () => start.fetch(request)),
} satisfies ExportedHandler<Env>;
