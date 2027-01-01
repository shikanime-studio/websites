import type {
  Reply,
  Request,
  ToldTool,
  TurnedAway,
} from "@shikanime-studio/mcp";
import type { Duration } from "effect";
import type { Atom } from "effect/reactivity/Atom";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import { BrowserKeyValueStore } from "@effect/platform-browser";
import { Effect, Schema, Stream } from "effect";
import { keepAlive, kvs, make, runtime } from "effect/reactivity/Atom";
import { toStream } from "effect/reactivity/AtomRegistry";

/** What is known of the assistants that use the app, and what they may do. */

/**
 * Where this browser looks for assistants: nowhere, online, or on this computer
 * first. Nobody chooses it. Who an assistant is and what it may use is asked in
 * Accounts, and this only spares everyone else the looking.
 */
export const AssistantReachSchema = Schema.Literals([
  "nowhere",
  "online",
  "computer",
]);
export type AssistantReach = typeof AssistantReachSchema.Type;

export const assistantReachAtom = keepAlive(
  kvs({
    runtime: runtime(BrowserKeyValueStore.layerLocalStorage),
    key: "studio-assistant-reach",
    schema: AssistantReachSchema,
    defaultValue: (): AssistantReach => "nowhere",
  }),
);

/** Whether it may change things too, and not only look. */
export const isAssistantEditingAtom = keepAlive(
  kvs({
    runtime: runtime(BrowserKeyValueStore.layerSessionStorage),
    key: "studio-assistant-edits",
    schema: Schema.Boolean,
    defaultValue: () => false,
  }),
);

/** A program on this computer by its port, or the room for those elsewhere. */
export type AssistantWay = number | "room";

/** What an assistant asked, and the way it came. */
export interface LastAsked extends Request {
  readonly way: AssistantWay;
}

export interface AssistantState {
  /** Each assistant app has a program of its own, on a port of its own. */
  readonly connected: ReadonlySet<AssistantWay>;
  /** What it asked last. */
  readonly last: LastAsked | null;
  /** Another tab that took over is none: the one used last answers. */
  readonly problem: Exclude<TurnedAway["reason"], "replaced"> | null;
}

export const NoAssistant: AssistantState = {
  connected: new Set(),
  last: null,
  problem: null,
};

export const assistantStateAtom = keepAlive(make(NoAssistant));

/** What was asked last, by one whose connection is still there. */
export const lastHere = ({
  connected,
  last,
}: AssistantState): LastAsked | null =>
  last && connected.has(last.way) ? last : null;

/**
 * How the assistant that uses the app reaches it, or null for none. That those
 * elsewhere can reach it does not count until one asks for something, as most of
 * the time none does.
 */
export const assistantHereAtom = make((get) => {
  const state = get(assistantStateAtom);
  if (lastHere(state)?.way === "room") return "online";
  return [...state.connected].some((way) => way !== "room") ? "computer" : null;
});

/** Whether an assistant uses the app. */
export const isAssistantHereAtom = make(
  (get) => get(assistantHereAtom) !== null,
);

export interface AssistantOptions<R> {
  readonly accountsSite: string;
  readonly answer: (
    request: Request,
    canEdit: boolean,
    registry: AtomRegistry,
  ) => Effect.Effect<Reply, never, R>;
  /** What the app answers besides the tools that the program knows. */
  readonly tools?: Atom<readonly ToldTool[]>;
  /** Before a program is looked for again that is not there. */
  readonly retryDelay?: Duration.Input;
}

type Change = (state: AssistantState) => Partial<AssistantState>;

export const changeState = (registry: AtomRegistry, change: Change) =>
  Effect.sync(() =>
    registry.update(assistantStateAtom, (state) => ({
      ...state,
      ...change(state),
    })),
  );

export const setConnected = (
  registry: AtomRegistry,
  way: AssistantWay,
  isConnected: boolean,
) =>
  changeState(registry, ({ connected }) => {
    const others = [...connected].filter((one) => one !== way);
    return { connected: new Set(isConnected ? [...others, way] : others) };
  });

/** Answers what an assistant asks, and shows that it did. */
export const answeringWith =
  <R>(
    registry: AtomRegistry,
    way: AssistantWay,
    { answer }: Pick<AssistantOptions<R>, "answer">,
  ) =>
  (request: Request) =>
    Effect.andThen(
      changeState(registry, () => ({ last: { ...request, way } })),
      answer(request, registry.get(isAssistantEditingAtom), registry),
    );

/** What this page has besides the tools that are known without it. */
export const toldBy = <R>(
  registry: AtomRegistry,
  { tools }: Pick<AssistantOptions<R>, "tools">,
) => (tools ? toStream(registry, tools) : Stream.empty);
