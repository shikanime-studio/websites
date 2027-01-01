import type { CompanionPolicy } from "./lib/policy";
import {
  NodeRuntime,
  NodeServices,
  NodeSocketServer,
} from "@effect/platform-node";
import { LocalKey } from "@shikanime-studio/mcp/local-key";
import { siteOf } from "@shikanime-studio/sdk/site";
import { Config, Console, Effect, Semaphore } from "effect";
import { attach } from "./companion";
import { companionPolicy } from "./lib/policy";
import { ThisComputer } from "./messages";

/** What a person starts, and leaves open while they use Fade. */

/** Whether Fade is that of the development server on this computer. */
const isDevelopment = Config.Boolean("STUDIO_DEVELOPMENT").pipe(
  Config.withDefault(false),
);

/** Opens the page to sign in on, and says where it is. */
const signInTo = Effect.fnUntraced(
  function* (site: string) {
    const { signIn } = yield* LocalKey;
    const link = yield* signIn(`${site}/settings?section=ai`);
    yield* Console.log(
      `Sign in with your studio account, on the page that opened: ${link}`,
    );
  },
  Effect.catch((error) => Effect.logError("No port to sign in on:", error)),
);

/** Asks for a new sign-in once for each key that a page refused. */
const makeRefused = Effect.fnUntraced(function* (site: string) {
  const own = yield* Effect.context<LocalKey>();
  const asked = new Set<string>();
  return (secret: string) => {
    if (asked.has(secret)) return Effect.void;
    asked.add(secret);
    return Effect.provideContext(signInTo(site), own);
  };
});

const serve = Effect.fnUntraced(function* (
  { message, port, ...policy }: CompanionPolicy,
  site: string,
) {
  const { kept } = yield* LocalKey;
  const refused = yield* makeRefused(site);
  const turn = yield* Semaphore.make(1);
  const { run } = yield* NodeSocketServer.makeWebSocket({
    host: ThisComputer,
    port,
    maxPayload: message,
    // A browser always says which site a connection comes from.
    verifyClient: (request: { origin: string }) => request.origin === site,
  });
  yield* Console.log(
    "The companion is running. Leave this open while you use Fade.",
  );
  if ((yield* kept) === null) yield* signInTo(site);
  yield* run((socket) =>
    attach(socket, { ...policy, secret: kept, refused, turn }),
  );
});

const program = Effect.gen(function* () {
  const policy = yield* companionPolicy;
  const isLocal = yield* isDevelopment;
  const accountsSite = siteOf("accounts", undefined, isLocal);
  yield* serve(policy, siteOf("fade", undefined, isLocal)).pipe(
    Effect.provide(LocalKey.layer({ ...policy, accountsSite })),
  );
});

NodeRuntime.runMain(
  program.pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
);
