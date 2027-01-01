import type { Semaphore } from "effect";
import type { Socket } from "effect/socket/Socket";
import type { CompanionPolicy } from "./lib/policy";
import { talk } from "@shikanime-studio/mcp";
import { Effect } from "effect";
import { runAgent } from "./agent";
import { runCamera } from "./camera";
import { welcome } from "./greeting";
import { ToCompanion, ToPage } from "./messages";
import { findAll } from "./programs";

export interface CompanionOptions extends Pick<
  CompanionPolicy,
  "greeting" | "adapters" | "camera"
> {
  /** What the page knows too, or null while nobody signed in. Never sent. */
  readonly secret: Effect.Effect<string | null>;
  /** Hears that a page has another one than this. */
  readonly refused: (secret: string) => Effect.Effect<void>;
  /** Only one tab at a time has the camera. */
  readonly turn: Semaphore.Semaphore;
}

/**
 * Goes along with a tab until it closes. It may stay only to see what there is,
 * start one assistant, or wait for the photos of a camera. Both end with it.
 */
export const attach = Effect.fnUntraced(
  function* (
    socket: Socket,
    { secret: known, refused, greeting, ...options }: CompanionOptions,
  ) {
    const secret = yield* known;
    if (secret === null) return;
    const connection = yield* talk(socket, ToCompanion, ToPage);
    const assistants = yield* findAll;
    const isKnown = yield* welcome(connection, { secret, assistants }).pipe(
      Effect.timeout(greeting),
    );
    if (!isKnown) return yield* refused(secret);
    const said = yield* connection.receive;
    if (said._tag === "start") {
      yield* runAgent(said.assistant, connection, options);
    }
    if (said._tag === "shoot") yield* runCamera(connection, options);
  },
  Effect.scoped,
  // A tab that closes is no error, and there is nobody else to tell.
  Effect.ignore({ log: "Debug" }),
);
