import type { Request, TurnedAway } from "@shikanime-studio/fade-mcp";
import { BrowserKeyValueStore } from "@effect/platform-browser";
import { BridgePorts, servePage } from "@shikanime-studio/fade-mcp";
import { Effect, Schema } from "effect";
import { keepAlive, kvs, make, runtime } from "effect/reactivity/Atom";
import { toStream } from "effect/reactivity/AtomRegistry";
import { layerWebSocketConstructorGlobal } from "effect/socket/Socket";
import { editsRuntime } from "../edits/edit-session";
import { toldToolsAtom } from "./ability-atoms";
import { answerAssistant } from "./assistant";

/** Letting an assistant on this computer at the photos of the open folder. */

/** The code of the assistant's program, kept so that it is entered once. */
export const assistantCodeAtom = keepAlive(
  kvs({
    runtime: runtime(BrowserKeyValueStore.layerLocalStorage),
    key: "fade-assistant-code",
    schema: Schema.String,
    defaultValue: () => "",
  }),
);

/** Whether it may connect: until the user stops it, or this tab closes. */
export const isAssistantAllowedAtom = keepAlive(
  kvs({
    runtime: runtime(BrowserKeyValueStore.layerSessionStorage),
    key: "fade-assistant",
    schema: Schema.Boolean,
    defaultValue: () => false,
  }),
);

/** Whether it may edit photos too, and not only look at them. */
export const isAssistantEditingAtom = keepAlive(
  kvs({
    runtime: runtime(BrowserKeyValueStore.layerSessionStorage),
    key: "fade-assistant-edits",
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

/** The program may start after Fade, and start again. */
const RetryDelay = "5 seconds";

/** Connects for as long as something mounts this and the user allows it. */
export const assistantLinkAtom = editsRuntime.atom((get) => {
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
      tools: toStream(registry, toldToolsAtom),
      onOpen: Effect.andThen(
        change(() => ({ problem: null })),
        setConnected(port, true),
      ),
      answer: (request) =>
        Effect.andThen(
          change(() => ({ last: request })),
          answerAssistant(
            request,
            registry,
            registry.get(isAssistantEditingAtom),
          ),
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
});
