import type { AcpMessage, AssistantId } from "./messages";
import { talk } from "@shikanime-studio/mcp";
import { Effect, FiberSet } from "effect";
import { makeWebSocket } from "effect/socket/Socket";
import { introduce } from "./greeting";
import { ThisComputer, ToCompanion, ToPage } from "./messages";

/** The page's end of the connection. */

export { TurnedAway } from "./greeting";

export interface PageOptions {
  readonly port: number;
  /** What the companion knows too. It is never sent. */
  readonly secret: string;
}

/** Reaches the companion. `closed` ends when it is gone. */
export const open = Effect.fnUntraced(function* ({
  port,
  secret,
}: PageOptions) {
  const socket = yield* makeWebSocket(`ws://${ThisComputer}:${port}`);
  const connection = yield* talk(socket, ToPage, ToCompanion);
  const assistants = yield* introduce(connection, secret);
  return {
    ...connection,
    assistants,
    closed: Effect.ignore(Effect.forever(connection.receive)),
  };
});

/** An assistant that runs until the scope closes, as two streams of ACP. */
export const start = Effect.fnUntraced(function* (
  assistant: AssistantId,
  options: PageOptions,
) {
  const { receive, send } = yield* open(options);
  yield* send({ _tag: "start", assistant });
  const run = yield* FiberSet.makeRuntimePromise();
  const readable = new ReadableStream<AcpMessage>({
    pull: (controller) =>
      run(receive).then(
        (said) => {
          // A stream asks again only once it was given something.
          if (said._tag === "acp") controller.enqueue(said.message);
          else controller.close();
        },
        (cause: unknown) => controller.error(cause),
      ),
  });
  const writable = new WritableStream<AcpMessage>({
    write: (message) => run(send({ _tag: "acp", message })),
  });
  return { readable, writable };
});
