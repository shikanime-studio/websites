import { limitApi } from "@shikanime-studio/foundation/limits/api-limit";
import { bySession } from "@shikanime-studio/foundation/limits/askers";
import { loggedAnswer } from "@shikanime-studio/foundation/logged-answer";
import start from "@tanstack/react-start/server-entry";
import { env } from "cloudflare:workers";
import { SITE } from "./lib/config";
import { answerLive } from "./lib/live/live-positions";
import { authSecret } from "./lib/secrets";
import { telemetry } from "./lib/telemetry";

export { LivePositions } from "./lib/live/live-positions";

const limit = {
  site: SITE,
  askers: [bySession({ site: SITE, secret: authSecret })],
  people: env.PEOPLE_PACE,
  addresses: env.ADDRESS_PACE,
  telemetry,
};

/** A socket is no page: TanStack Start would lose it on the way back. */
const answer = async (request: Request): Promise<Response> =>
  (await loggedAnswer(request, telemetry, () => answerLive(request))) ??
  start.fetch(request);

/** Where every request to this app comes in. */
export default {
  fetch: (request) => limitApi(limit, request, () => answer(request)),
} satisfies ExportedHandler<Env>;
