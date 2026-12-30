import { limitApi } from "@shikanime-studio/app/limits/api-limit";
import { bySession } from "@shikanime-studio/app/limits/askers";
import start from "@tanstack/react-start/server-entry";
import { env } from "cloudflare:workers";
import { SITE } from "./lib/config";
import { telemetry } from "./lib/telemetry";

const limit = {
  site: SITE,
  askers: [bySession({ site: SITE, secret: env.BETTER_AUTH_SECRET })],
  people: env.PEOPLE_PACE,
  addresses: env.ADDRESS_PACE,
  telemetry,
};

/** Where every request to this app comes in. */
export default {
  fetch: (request) => limitApi(limit, request, () => start.fetch(request)),
} satisfies ExportedHandler<Env>;
