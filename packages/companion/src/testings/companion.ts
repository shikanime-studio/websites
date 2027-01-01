import type { AssistantId } from "../messages";
import type { ComputerOptions } from "./computer";
import { NodeServices, NodeSocketServer } from "@effect/platform-node";
import { Settings } from "@shikanime-studio/std";
import { ConfigProvider, Effect, Semaphore } from "effect";
import { attach } from "../companion";
import { companionPolicy } from "../lib/policy";
import { ThisComputer } from "../messages";
import { makeComputer } from "./computer";

/** A companion for tests, whose assistants are stand-ins. */

const { adapters, camera, greeting } = Effect.runSync(
  // A stand-in answers at once, so nobody has to wait for it.
  Settings.decided({
    STUDIO_CAMERA_ROUND: "50 millis",
    STUDIO_CAMERA_SETTLED: "300 millis",
    // So that a photo of a test has several.
    STUDIO_CAMERA_PART: "1000",
  })(companionPolicy),
);

export const secret = "what both know";

export const withCompanion = <A, E>(
  installed: ReadonlyArray<AssistantId>,
  use: (port: number) => Effect.Effect<A, E>,
  options?: ComputerOptions,
): Promise<A> =>
  Effect.gen(function* () {
    const { address, run } = yield* NodeSocketServer.makeWebSocket({
      host: ThisComputer,
      port: 0,
    });
    const turn = yield* Semaphore.make(1);
    yield* Effect.forkScoped(
      run((socket) =>
        attach(socket, {
          secret: Effect.succeed(secret),
          refused: () => Effect.void,
          ...{ greeting, adapters, camera, turn },
        }),
      ),
    );
    if (!("port" in address)) throw new Error("Not a port");
    return yield* use(address.port);
  }).pipe(
    Effect.scoped,
    Effect.provide(NodeServices.layer),
    Effect.provideService(
      ConfigProvider.ConfigProvider,
      ConfigProvider.fromUnknown(makeComputer(installed, options)),
    ),
    Effect.runPromise,
  );
