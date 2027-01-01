import type { AgentEvent, AgentTool } from "@earendil-works/pi-agent-core";
import type { ModelFailed } from "../../model";
import type { Picture } from "../../tool";
import type { Thinker } from "../thinker";
import { Agent } from "@earendil-works/pi-agent-core";
import { Effect, Option } from "effect";
import { roomOf, sumUp } from "./sum-up";

/** Pi, for one conversation with one app. */

export interface Options {
  readonly instructions: string;
  /** How often the model is asked for one ask of the person. */
  readonly mostRounds: number;
  /** How many asks a model with little room is told, the last one included. */
  readonly remembers: number;
  /** From how many tokens on a conversation is summed up before the next ask. */
  readonly sumsUpAt: number;
  /** The same, by how much of the room of the model is full. */
  readonly shareOfRoom: number;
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

/**
 * Forgets all that was said once it is too long, and gives the summary that takes
 * its place. A model with little room forgets by itself.
 */
const shorten = Effect.fnUntraced(function* (
  agent: Agent,
  { info, streamFn, isForgetful }: Thinker,
  { sumsUpAt, shareOfRoom }: Pick<Options, "shareOfRoom" | "sumsUpAt">,
  signal: AbortSignal,
) {
  const { messages } = agent.state;
  const most = Math.min(sumsUpAt, info.contextWindow * shareOfRoom);
  if (isForgetful || roomOf(messages) < most) return Option.none<string>();
  const summary = yield* sumUp({ info, streamFn }, messages, signal);
  // The instructions and the tools stay.
  if (Option.isSome(summary)) agent.reset();
  return summary;
});

/** How the last ask ended, by what is at the end. */
const endingOf = ({ state }: Agent): Ending | "failed" => {
  const last = state.messages.at(-1);
  // Only when it is not let go on does it end on what a tool answered.
  if (last?.role !== "assistant") return "max_turn_requests";
  if (last.stopReason === "error") return "failed";
  return last.stopReason === "aborted" ? "cancelled" : "end_turn";
};

export function makeSession(
  { instructions, mostRounds, remembers, ...limits }: Options,
  thinker: Thinker,
  tools: Array<AgentTool<object, unknown>>,
): Session {
  const { info, streamFn, isForgetful, failure } = thinker;
  let rounds = 0;
  let asking = new AbortController();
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
  return {
    cancel: Effect.sync(() => {
      asking.abort();
      agent.abort();
    }),
    prompt: Effect.fnUntraced(function* ({ text, pictures }, onEvent) {
      // What was stopped may still be on its way out.
      yield* Effect.promise(() => agent.waitForIdle());
      rounds = 0;
      const { signal } = (asking = new AbortController());
      yield* Effect.acquireRelease(
        Effect.sync(() => agent.subscribe(onEvent)),
        (unsubscribe) => Effect.sync(unsubscribe),
      );
      const images = pictures.map(({ data, mimeType }) => ({
        ...{ type: "image" as const, data, mimeType },
      }));
      const summary = yield* shorten(agent, thinker, limits, signal);
      if (signal.aborted) return "cancelled";
      const words = [...Option.toArray(summary), text].join("\n\n");
      yield* Effect.promise(() => agent.prompt(words, images));
      const ending = endingOf(agent);
      return ending === "failed" ? yield* Effect.fail(failure()) : ending;
    }, Effect.scoped),
  };
}
