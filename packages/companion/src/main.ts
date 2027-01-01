import {
  NodeRuntime,
  NodeServices,
  NodeSocketServer,
} from "@effect/platform-node";
import { siteOf } from "@shikanime-studio/sdk/site";
import { Config, Console, Effect, Semaphore } from "effect";
import { attach } from "./companion";
import { companionPolicy } from "./lib/policy";
import { ThisComputer } from "./messages";

/** What a person starts, and leaves open while they use Fade. */

/** What the person's own programs and tabs share, and nobody else knows. */
const localKey = Config.String("STUDIO_LOCAL_KEY");

/** Whether Fade is that of the development server on this computer. */
const isDevelopment = Config.Boolean("STUDIO_DEVELOPMENT").pipe(
  Config.withDefault(false),
);

const program = Effect.gen(function* () {
  const { adapters, camera, greeting, message, port } = yield* companionPolicy;
  const site = siteOf("fade", undefined, yield* isDevelopment);
  const secret = yield* localKey;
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
  yield* run((socket) =>
    attach(socket, { secret, greeting, adapters, camera, turn }),
  );
});

NodeRuntime.runMain(
  program.pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
);
