import type {
  Reply,
  Request,
  ToldTool,
  TurnedAway,
} from "@shikanime-studio/mcp";
import type { Atom, AtomContext } from "effect/reactivity/Atom";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import { BrowserKeyValueStore } from "@effect/platform-browser";
import { BridgePorts, servePage } from "@shikanime-studio/mcp";
import { Effect, Schema, Stream } from "effect";
import { keepAlive, kvs, make, runtime } from "effect/reactivity/Atom";
import { toStream } from "effect/reactivity/AtomRegistry";
import { layerWebSocketConstructorGlobal } from "effect/socket/Socket";

/** Letting an assistant on this computer use the app that is open. */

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

/** Whether it may change things too, and not only look. */
export const isAssistantEditingAtom = keepAlive(
  kvs({
    runtime: runtime(BrowserKeyValueStore.layerSessionStorage),
    key: "studio-assistant-edits",
    schema: Schema.Boolean,
    defaultValue: () => false,
  }),
);

export interface AssistantState {
  /** Each assistant app has a program of its own, on a port of its own. */
  readonly connected: ReadonlySet<number>;
  /** What it asked last. */
  readonly last: Request | null;
  readonly problem: TurnedAway["reason"] | null;
}

const NoAssistant: AssistantState = {
  connected: new Set(),
  last: null,
  problem: null,
};

export const assistantStateAtom = keepAlive(make(NoAssistant));

/** The program may start after the app, and start again. */
const RetryDelay = "5 seconds";

export interface AssistantOptions<R> {
  readonly answer: (
    request: Request,
    canEdit: boolean,
    registry: AtomRegistry,
  ) => Effect.Effect<Reply, never, R>;
  /** What the app answers besides the tools that the program knows. */
  readonly tools?: Atom<readonly ToldTool[]>;
}

/**
 * Connects the app, for as long as something mounts the atom that this is in
 * and the user allows it.
 */
export function linkAssistant<R>(
  get: AtomContext,
  { answer, tools }: AssistantOptions<R>,
): Effect.Effect<void, never, R> {
  const code = get(assistantCodeAtom);
  if (!get(isAssistantAllowedAtom) || !code) return Effect.void;
  const { registry } = get;
  const change = (update: (state: AssistantState) => Partial<AssistantState>) =>
    Effect.sync(() =>
      registry.update(assistantStateAtom, (state) => ({
        ...state,
        ...update(state),
      })),
    );
  const setConnected = (port: number, isConnected: boolean) =>
    change(({ connected }) => {
      const others = [...connected].filter((one) => one !== port);
      return { connected: new Set(isConnected ? [...others, port] : others) };
    });

  const serve = (port: number) =>
    servePage({
      port,
      code,
      tools: tools ? toStream(registry, tools) : Stream.empty,
      onOpen: Effect.andThen(
        change(() => ({ problem: null })),
        setConnected(port, true),
      ),
      answer: (request) =>
        Effect.andThen(
          change(() => ({ last: request })),
          answer(request, registry.get(isAssistantEditingAtom), registry),
        ),
    }).pipe(
      Effect.catchTag("TurnedAway", ({ reason }) =>
        Effect.andThen(
          change(() => ({ problem: reason })),
          Effect.sync(() => {
            // Taking it back would have two tabs fight over it.
            if (reason === "replaced") {
              registry.set(isAssistantAllowedAtom, false);
            }
          }),
        ),
      ),
      // Nothing listens there, or it stopped.
      Effect.ignore({ log: true }),
      Effect.ensuring(setConnected(port, false)),
      Effect.andThen(Effect.sleep(RetryDelay)),
      Effect.forever,
    );

  return Effect.andThen(
    change(() => NoAssistant),
    Effect.forEach(BridgePorts, serve, {
      concurrency: "unbounded",
      discard: true,
    }),
  ).pipe(Effect.provide(layerWebSocketConstructorGlobal));
}
