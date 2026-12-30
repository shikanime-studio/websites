import { limitApi } from "@shikanime-studio/foundation/limits/api-limit";
import { bySession } from "@shikanime-studio/foundation/limits/askers";
import start from "@tanstack/react-start/server-entry";
import { env } from "cloudflare:workers";
import { Effect } from "effect";
import { SITE } from "./lib/config";
import { authSecret } from "./lib/secrets";
import { feedAll } from "./lib/sources/hourly";
import { telemetry } from "./lib/telemetry";

const limit = {
  site: SITE,
  askers: [bySession({ site: SITE, secret: authSecret })],
  people: env.PEOPLE_PACE,
  addresses: env.ADDRESS_PACE,
  telemetry,
};

/** Where every request to this app comes in, and what it does each hour. */
export default {
  fetch: (request) => limitApi(limit, request, () => start.fetch(request)),
  scheduled: () => Effect.runPromise(feedAll),
} satisfies ExportedHandler<Env>;
