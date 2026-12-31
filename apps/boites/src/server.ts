import { RpcPath } from "@shikanime-studio/boites-sdk/boxes";
import { limitApi } from "@shikanime-studio/foundation/limits/api-limit";
import { bySession, byToken } from "@shikanime-studio/foundation/limits/askers";
import start from "@tanstack/react-start/server-entry";
import { env } from "cloudflare:workers";
import { Effect, ErrorReporter } from "effect";
import { callerOf } from "./lib/callers";
import { clean } from "./lib/clean";
import { ACCOUNTS_SITE, PAGES, SITE } from "./lib/config";
import { chargeRoom } from "./lib/credit/charge";
import { workerCredit } from "./lib/credit/worker-credit";
import { byPass } from "./lib/passes";
import { authSecret } from "./lib/secrets";
import { telemetry } from "./lib/telemetry";
import { workerStore } from "./lib/worker-store";
import { handleRpc } from "./rpc/server";

const limit = {
  site: SITE,
  askers: [
    bySession({ site: SITE, secret: authSecret }),
    byPass(authSecret),
    byToken({ accountsSite: ACCOUNTS_SITE, site: SITE }),
  ],
  people: env.PEOPLE_PACE,
  addresses: env.ADDRESS_PACE,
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
        : start.fetch(request),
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
