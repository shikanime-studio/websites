import type { AgentEvent, AgentTool } from "@earendil-works/pi-agent-core";
import type { Model, ModelFailed } from "../../model";
import type { Run } from "../run";
import { Agent } from "@earendil-works/pi-agent-core";
import { Effect, Option } from "effect";
import { piModel, streamOf } from "../pi-model";

/** Pi, for one conversation with one app. */

export interface Options {
  readonly model: Model;
  readonly instructions: string;
  /** How often the model is asked for one ask of the person. */
  readonly mostRounds: number;
  /** How many asks it remembers, the one at hand included. */
  readonly remembers: number;
}

/** How an ask ended, in the words of ACP. */
export type Ending = "end_turn" | "cancelled" | "max_turn_requests";

export interface Session {
  readonly prompt: (
    text: string,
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
  { model, instructions, mostRounds, remembers }: Options,
  tools: Array<AgentTool<object, unknown>>,
  run: Run,
): Session {
  let rounds = 0;
  let failure = Option.none<ModelFailed>();
  const watched: Model = {
    id: model.id,
    reply: (turn) =>
      Effect.tapError(model.reply(turn), (failed) =>
        Effect.sync(() => {
          failure = Option.some(failed);
        }),
      ),
  };
  const agent = new Agent({
    initialState: { systemPrompt: instructions, model: piModel(model), tools },
    streamFn: streamOf(watched, run),
    transformContext: (messages) =>
      Promise.resolve(lastAsks(messages, remembers)),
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
  const start = Effect.sync(() => {
    rounds = 0;
    failure = Option.none();
  });
  return {
    cancel: Effect.sync(() => agent.abort()),
    prompt: Effect.fnUntraced(function* (text, onEvent) {
      // What was stopped may still be on its way out.
      yield* Effect.promise(() => agent.waitForIdle());
      yield* start;
      yield* Effect.acquireRelease(
        Effect.sync(() => agent.subscribe(onEvent)),
        (unsubscribe) => Effect.sync(unsubscribe),
      );
      yield* Effect.promise(() => agent.prompt(text));
      return yield* Option.match(failure, {
        onNone: () => Effect.sync(ending),
        onSome: Effect.fail,
      });
    }, Effect.scoped),
  };
}
