import type { Socket } from "effect/socket/Socket";
import type { CompanionPolicy } from "./lib/policy";
import { talk } from "@shikanime-studio/mcp";
import { Effect } from "effect";
import { runAgent } from "./agent";
import { welcome } from "./greeting";
import { ToCompanion, ToPage } from "./messages";
import { findAll } from "./programs";

export interface CompanionOptions extends Pick<
  CompanionPolicy,
  "greeting" | "adapters"
> {
  /** What the page knows too. It is never sent. */
  readonly secret: string;
}

/**
 * Goes along with a tab until it closes. It may stay only to see what there is,
 * or start one assistant, which ends with it.
 */
export const attach = Effect.fnUntraced(
  function* (socket: Socket, { secret, greeting, adapters }: CompanionOptions) {
    const connection = yield* talk(socket, ToCompanion, ToPage);
    const assistants = yield* findAll;
    const isKnown = yield* welcome(connection, { secret, assistants }).pipe(
      Effect.timeout(greeting),
    );
    if (!isKnown) return;
    const said = yield* connection.receive;
    if (said._tag !== "start") return;
    yield* runAgent(said.assistant, connection, { adapters });
  },
  Effect.scoped,
  // A tab that closes is no error, and there is nobody else to tell.
  Effect.ignore({ log: "Debug" }),
);
