import { RpcPath } from "@shikanime-studio/boites-sdk/boxes";
import { limitApi } from "@shikanime-studio/foundation/limits/api-limit";
import { bySession, byToken } from "@shikanime-studio/foundation/limits/askers";
import { loggedAnswer } from "@shikanime-studio/foundation/logged-answer";
import { assistantAddress } from "@shikanime-studio/sdk/assistants";
import start from "@tanstack/react-start/server-entry";
import { Effect, ErrorReporter } from "effect";
import { answerAssistant } from "./lib/assistant/assistant-room";
import { callerOf } from "./lib/callers";
import { clean } from "./lib/clean";
import { ACCOUNTS_SITE, PAGES, SITE } from "./lib/config";
import { chargeRoom } from "./lib/credit/charge";
import { workerCredit } from "./lib/credit/worker-credit";
import { byPass } from "./lib/passes";
import { authSecret } from "./lib/secrets";
import { telemetry } from "./lib/telemetry";
import { workerStore } from "./lib/worker-store";
import { paces } from "./platform";
import { handleRpc } from "./rpc/server";

export { AssistantRoom } from "./lib/assistant/assistant-room";

const limit = {
  site: SITE,
  askers: [
    bySession({ site: SITE, secret: authSecret }),
    byPass(authSecret),
    byToken({ accountsSite: ACCOUNTS_SITE, site: SITE }),
    byToken({ accountsSite: ACCOUNTS_SITE, site: assistantAddress(SITE) }),
  ],
  people: paces.people,
  addresses: paces.addresses,
  telemetry,
};

/** The calls of the apps and of the page, apart from the pages themselves. */
const isCall = (request: Request) =>
  new URL(request.url).pathname.startsWith(RpcPath);

/** What was erased first is not paid for. */
const daily = Effect.gen(function* () {
  const store = workerStore();
  yield* Effect.logInfo("Cleaned up:", yield* clean(store));
  const paid = yield* Effect.provide(chargeRoom(store), workerCredit);
  yield* Effect.logInfo("Paid for room:", paid);
});

/** A socket is no page: TanStack Start would lose it on the way back. */
const answer = async (request: Request): Promise<Response> =>
  (await loggedAnswer(request, telemetry, () => answerAssistant(request))) ??
  start.fetch(request);

/** Where every request to this app comes in. */
export default {
  fetch: (request) =>
    limitApi(limit, request, () =>
      isCall(request)
        ? handleRpc(request, {
            ...workerStore(),
            callerOf,
            secret: Effect.runSync(authSecret),
            pages: PAGES,
            telemetry,
          })
        : answer(request),
    ),
  scheduled: (_controller, _env, context) => {
    context.waitUntil(
      Effect.runPromise(
        daily.pipe(
          Effect.tapCause(ErrorReporter.report),
          Effect.provide(telemetry),
        ),
      ),
    );
  },
} satisfies ExportedHandler<Env>;
