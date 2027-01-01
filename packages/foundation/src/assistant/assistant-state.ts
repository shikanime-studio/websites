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

/** The code of the assistant's program, kept so that it is entered once. */
export const assistantCodeAtom = keepAlive(
  kvs({
    runtime: runtime(BrowserKeyValueStore.layerLocalStorage),
    key: "studio-assistant-code",
    schema: Schema.String,
    defaultValue: () => "",
  }),
);

/** Whether it may connect: until the user stops it, or this tab closes. */
export const isAssistantAllowedAtom = keepAlive(
  kvs({
    runtime: runtime(BrowserKeyValueStore.layerSessionStorage),
    key: "studio-assistant",
    schema: Schema.Boolean,
    defaultValue: () => false,
  }),
);

/** Whether assistants elsewhere may ask, in every tab of this browser. */
export const isAssistantReachingAtom = keepAlive(
  kvs({
    runtime: runtime(BrowserKeyValueStore.layerLocalStorage),
    key: "studio-assistant-reaching",
    schema: Schema.Boolean,
    defaultValue: () => false,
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

export interface AssistantState {
  /** Each assistant app has a program of its own, on a port of its own. */
  readonly connected: ReadonlySet<AssistantWay>;
  /** What it asked last. */
  readonly last: Request | null;
  readonly problem: TurnedAway["reason"] | null;
}

export const NoAssistant: AssistantState = {
  connected: new Set(),
  last: null,
  problem: null,
};

export const assistantStateAtom = keepAlive(make(NoAssistant));

/**
 * Whether an assistant uses the app. That those elsewhere can reach it does not
 * count until one asks for something, as most of the time none does.
 */
export const isAssistantHereAtom = make((get) => {
  const { connected, last } = get(assistantStateAtom);
  return [...connected].some((way) => way !== "room" || last !== null);
});

export interface AssistantOptions<R> {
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
    { answer }: Pick<AssistantOptions<R>, "answer">,
  ) =>
  (request: Request) =>
    Effect.andThen(
      changeState(registry, () => ({ last: request })),
      answer(request, registry.get(isAssistantEditingAtom), registry),
    );

/** What this page has besides the tools that are known without it. */
export const toldBy = <R>(
  registry: AtomRegistry,
  { tools }: Pick<AssistantOptions<R>, "tools">,
) => (tools ? toStream(registry, tools) : Stream.empty);
