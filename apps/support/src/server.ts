import { limitApi } from "@shikanime-studio/foundation/limits/api-limit";
import { bySession } from "@shikanime-studio/foundation/limits/askers";
import start from "@tanstack/react-start/server-entry";
import { SITE } from "./lib/config";
import { authSecret } from "./lib/secrets";
import { telemetry } from "./lib/telemetry";
import { paces } from "./platform";

const limit = {
  site: SITE,
  askers: [bySession({ site: SITE, secret: authSecret })],
  people: paces.people,
  addresses: paces.addresses,
  telemetry,
};

/** Where every request to this app comes in. */
export default {
  fetch: (request) => limitApi(limit, request, () => start.fetch(request)),
} satisfies ExportedHandler<Env>;
