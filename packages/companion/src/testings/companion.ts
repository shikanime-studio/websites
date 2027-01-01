import type { AssistantId } from "../messages";
import type { ComputerOptions } from "./computer";
import { Effect, Layer } from "effect";
import { WebSocketConstructor } from "effect/socket/Socket";
import { site, startProgram } from "./program";

/** The program for tests, whose assistants are stand-ins. */

export const secret = "5a".repeat(32);

// A stand-in answers at once, so nobody has to wait for it.
const settings = {
  STUDIO_CAMERA_LOOK: "20 millis",
  STUDIO_CAMERA_ROUND: "50 millis",
  STUDIO_CAMERA_TRIES: "100",
  // So that a photo of a test has several.
  STUDIO_CAMERA_PART: "1000",
};

/** Says where it comes from, as a browser does. */
export const layerPage = (origin: string = site) =>
  Layer.succeed(
    WebSocketConstructor,
    // Node takes headers, which the types of browsers don't know.
    (url) => Reflect.construct(WebSocket, [url, { headers: { origin } }]),
  );

export const withCompanion = <A, E>(
  installed: ReadonlyArray<AssistantId>,
  use: (port: number) => Effect.Effect<A, E>,
  options?: ComputerOptions,
): Promise<A> =>
  Effect.acquireUseRelease(
    Effect.promise(() =>
      startProgram(installed, { ...options, secret, settings, port: 0 }),
    ),
    ({ port }) => use(port),
    ({ stop }) => Effect.promise(stop),
  ).pipe(Effect.runPromise);
