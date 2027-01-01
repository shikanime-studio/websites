import { limitApi } from "@shikanime-studio/foundation/limits/api-limit";
import { bySession, byToken } from "@shikanime-studio/foundation/limits/askers";
import { loggedAnswer } from "@shikanime-studio/foundation/logged-answer";
import { assistantAddress } from "@shikanime-studio/sdk/assistants";
import start from "@tanstack/react-start/server-entry";
import { Effect } from "effect";
import { answerAssistant } from "./lib/assistant/assistant-room";
import { ACCOUNTS_SITE, SITE } from "./lib/config";
import { eraseLeft } from "./lib/own-merch/hourly";
import { authSecret } from "./lib/secrets";
import { feedAll } from "./lib/sources/hourly";
import { telemetry } from "./lib/telemetry";
import { paces } from "./platform";

export { AssistantRoom } from "./lib/assistant/assistant-room";

const limit = {
  site: SITE,
  askers: [
    bySession({ site: SITE, secret: authSecret }),
    byToken({ accountsSite: ACCOUNTS_SITE, site: assistantAddress(SITE) }),
  ],
  ...paces,
  telemetry,
};

/** A socket is no page: TanStack Start would lose it on the way back. */
const answer = async (request: Request): Promise<Response> =>
  (await loggedAnswer(request, telemetry, () => answerAssistant(request))) ??
  start.fetch(request);

/** Where every request to this app comes in, and what it does each hour. */
export default {
  fetch: (request) => limitApi(limit, request, () => answer(request)),
  scheduled: () => Effect.runPromise(Effect.andThen(eraseLeft, feedAll)),
} satisfies ExportedHandler<Env>;
