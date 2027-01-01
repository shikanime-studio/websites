import type { AgentEvent, AgentTool } from "@earendil-works/pi-agent-core";
import type { ModelFailed } from "../../model";
import type { ReplyLimits } from "../../reply";
import type { Picture } from "../../tool";
import type { Thinker } from "../thinker";
import { Agent } from "@earendil-works/pi-agent-core";
import { Effect } from "effect";

/** Pi, for one conversation with one app. */

export interface Options {
  readonly instructions: string;
  /** How often the model is asked for one ask of the person. */
  readonly mostRounds: number;
  /** How many asks a model with little room is told, the last one included. */
  readonly remembers: number;
  /** Only for a model at a provider. */
  readonly reply: ReplyLimits;
}

/** How an ask ended, in the words of ACP. */
export type Ending = "end_turn" | "cancelled" | "max_turn_requests";

export interface Asked {
  readonly text: string;
  readonly pictures: ReadonlyArray<Picture>;
}

export interface Session {
  readonly prompt: (
    asked: Asked,
    onEvent: (event: AgentEvent) => void,
  ) => Effect.Effect<Ending, ModelFailed>;
  readonly cancel: Effect.Effect<void>;
}

/** A model with little room is told only of the last asks. */
export function lastAsks<M extends { readonly role: string }>(
  messages: ReadonlyArray<M>,
  most: number,
): Array<M> {
  const asks = messages.flatMap(({ role }, at) =>
    role === "user" ? [at] : [],
  );
  const from = asks.at(-most) ?? 0;
  // Pi keeps the instructions and the tools in messages of the system.
  return messages.filter(({ role }, at) => at >= from || role === "system");
}

export function makeSession(
  { instructions, mostRounds, remembers }: Options,
  { info, streamFn, isForgetful, failure }: Thinker,
  tools: Array<AgentTool<object, unknown>>,
): Session {
  let rounds = 0;
  const agent = new Agent({
    initialState: { systemPrompt: instructions, model: info, tools },
    streamFn,
    transformContext: (messages) =>
      Promise.resolve(isForgetful ? lastAsks(messages, remembers) : messages),
    finishTurn: () => {
      rounds += 1;
      return rounds >= mostRounds ? { action: "end" } : undefined;
    },
  });
  const ending = (): Ending => {
    const last = agent.state.messages.at(-1);
    if (last?.role === "assistant") {
      return last.stopReason === "aborted" ? "cancelled" : "end_turn";
    }
    // Only when it is not let go on does it end on what a tool answered.
    return "max_turn_requests";
  };
  const hasFailed = () => {
    const last = agent.state.messages.at(-1);
    return last?.role === "assistant" && last.stopReason === "error";
  };
  return {
    cancel: Effect.sync(() => agent.abort()),
    prompt: Effect.fnUntraced(function* ({ text, pictures }, onEvent) {
      // What was stopped may still be on its way out.
      yield* Effect.promise(() => agent.waitForIdle());
      rounds = 0;
      yield* Effect.acquireRelease(
        Effect.sync(() => agent.subscribe(onEvent)),
        (unsubscribe) => Effect.sync(unsubscribe),
      );
      const images = pictures.map(({ data, mimeType }) => ({
        ...{ type: "image" as const, data, mimeType },
      }));
      yield* Effect.promise(() => agent.prompt(text, images));
      if (hasFailed()) return yield* Effect.fail(failure());
      return ending();
    }, Effect.scoped),
  };
}
