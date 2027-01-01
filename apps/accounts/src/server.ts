import { limitApi } from "@shikanime-studio/foundation/limits/api-limit";
import { bySession, byToken } from "@shikanime-studio/foundation/limits/askers";
import { loggedAnswer } from "@shikanime-studio/foundation/logged-answer";
import { assistantAddress } from "@shikanime-studio/sdk/assistants";
import start from "@tanstack/react-start/server-entry";
import { answerAssistant } from "./lib/assistant/assistant-room";
import { createAuth } from "./lib/auth";
import { SITE } from "./lib/config";
import { authSecret } from "./lib/secrets";
import { telemetry } from "./lib/telemetry";
import { paces } from "./platform";

export { AssistantRoom } from "./lib/assistant/assistant-room";

// A deployed Worker can't reach itself through its own address.
const keys = () => createAuth().api.getJwks();

const limit = {
  site: SITE,
  askers: [
    bySession({ site: SITE, secret: authSecret }),
    byToken({ accountsSite: SITE, site: SITE, keys }),
    byToken({ accountsSite: SITE, site: assistantAddress(SITE), keys }),
  ],
  people: paces.people,
  addresses: paces.addresses,
  telemetry,
};

/** A socket is no page: TanStack Start would lose it on the way back. */
const answer = async (request: Request): Promise<Response> =>
  (await loggedAnswer(request, telemetry, () => answerAssistant(request))) ??
  start.fetch(request);

/** Where every request to this app comes in. */
export default {
  fetch: (request) => limitApi(limit, request, () => answer(request)),
} satisfies ExportedHandler<Env>;
