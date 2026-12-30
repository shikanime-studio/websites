import { loggedAnswer } from "@shikanime-studio/app/logged-answer";
import start from "@tanstack/react-start/server-entry";
import { answerLive } from "./lib/live/live-positions";
import { telemetry } from "./lib/telemetry";

export { LivePositions } from "./lib/live/live-positions";

/** A socket is no page: TanStack Start would lose it on the way back. */
export default {
  fetch: async (request: Request): Promise<Response> =>
    (await loggedAnswer(request, telemetry, () => answerLive(request))) ??
    start.fetch(request),
};
