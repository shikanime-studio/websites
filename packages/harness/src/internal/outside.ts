import type { AnyMessage, Stream } from "@agentclientprotocol/sdk/unstable";
import type { Event } from "../conversation";
import type { Outside } from "../outside";
import type { Shown, Tool } from "../tool";
import { Effect, Schema } from "effect";
import { isMessage } from "./acp/messages";

/** What is different with an assistant that isn't the harness of ours. */

/** What ACP answers when nobody signed in. */
export const isSignedOut = Schema.is(
  Schema.Struct({ code: Schema.Literal(-32000) }),
);

/** Claude's, for a plan of claude.ai, which only its own app may use. */
export const isPlanRefused = Schema.is(
  Schema.Struct({
    reason: Schema.Literal("claude_subscription_not_supported"),
  }),
);

/** What it says, without what is no message at all. */
export const open = ({ start }: Outside) =>
  Effect.map(start, ({ readable, writable }): Stream => ({
    writable,
    readable: readable.pipeThrough(
      new TransformStream<unknown, AnyMessage>({
        transform: (said, controller) => {
          if (isMessage(said)) controller.enqueue(said);
        },
      }),
    ),
  }));

const textOf = (answer: string | Shown) =>
  typeof answer === "string" ? answer : answer.text;

/**
 * Tools that tell when they are used. Each assistant has its own way to tell of
 * that, and some tell of more than the tools of the app. What ran here is sure.
 */
export const watched = (
  tools: ReadonlyArray<Tool>,
  tell: (event: Event) => void,
): ReadonlyArray<Tool> =>
  tools.map((tool) => ({
    ...tool,
    run: (input) =>
      Effect.suspend(() => {
        const id = crypto.randomUUID();
        tell({ _tag: "Called", id, tool: tool.name, input });
        const finish = (outcome: "done" | "refused", text: string) =>
          Effect.sync(() =>
            tell({ _tag: "Finished", id, outcome, input, text }),
          );
        return tool.run(input).pipe(
          Effect.tap((answer) => finish("done", textOf(answer))),
          Effect.tapError(({ message }) => finish("refused", message)),
        );
      }),
  }));
