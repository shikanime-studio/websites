import { limitApi } from "@shikanime-studio/foundation/limits/api-limit";
import { bySession, byToken } from "@shikanime-studio/foundation/limits/askers";
import { loggedAnswer } from "@shikanime-studio/foundation/logged-answer";
import start from "@tanstack/react-start/server-entry";
import { env } from "cloudflare:workers";
import { ACCOUNTS_SITE, SITE } from "./lib/config";
import { answerDevices } from "./lib/devices/device-room";
import { authSecret } from "./lib/secrets";
import { telemetry } from "./lib/telemetry";

const limit = {
  site: SITE,
  askers: [
    bySession({ site: SITE, secret: authSecret }),
    byToken({ accountsSite: ACCOUNTS_SITE, site: SITE }),
  ],
  people: env.PEOPLE_PACE,
  addresses: env.ADDRESS_PACE,
  telemetry,
};

export { DeviceRoom } from "./lib/devices/device-room";

/** A socket is no page: TanStack Start would lose it on the way back. */
const answer = async (request: Request): Promise<Response> =>
  (await loggedAnswer(request, telemetry, () => answerDevices(request))) ??
  start.fetch(request);

/** Where every request to this app comes in. */
export default {
  fetch: (request) => limitApi(limit, request, () => answer(request)),
} satisfies ExportedHandler<Env>;
