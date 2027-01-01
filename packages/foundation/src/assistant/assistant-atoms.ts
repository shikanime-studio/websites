import type { TurnedAway } from "@shikanime-studio/mcp";
import type { AtomContext } from "effect/reactivity/Atom";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { AssistantOptions } from "./assistant-state";
import { BridgePorts, servePage } from "@shikanime-studio/mcp";
import { Effect } from "effect";
import { layerWebSocketConstructorGlobal } from "effect/socket/Socket";
import { usualRetryDelay } from "../usual";
import {
  answeringWith,
  assistantCodeAtom,
  changeState,
  isAssistantAllowedAtom,
  isAssistantReachingAtom,
  NoAssistant,
  setConnected,
  toldBy,
} from "./assistant-state";
import { linkRoom } from "./room-link";

/** Letting an assistant use the app that is open. */

export { assistantStateAtom, isAssistantHereAtom } from "./assistant-state";

/** Tells why the program sent the app away. */
const tellTurnedAway = (
  registry: AtomRegistry,
  { reason }: Pick<TurnedAway, "reason">,
) =>
  Effect.andThen(
    changeState(registry, () => ({ problem: reason })),
    Effect.sync(() => {
      // Taking it back would have two tabs fight over it.
      if (reason === "replaced") registry.set(isAssistantAllowedAtom, false);
    }),
  );

/** Serves the program on a port, whenever there is one. */
const serveOn =
  <R>(
    registry: AtomRegistry,
    code: string,
    { retryDelay = usualRetryDelay, ...options }: AssistantOptions<R>,
  ) =>
  (port: number) =>
    servePage({
      ...{ port, code },
      tools: toldBy(registry, options),
      onOpen: Effect.andThen(
        changeState(registry, () => ({ problem: null })),
        setConnected(registry, port, true),
      ),
      answer: answeringWith(registry, options),
    }).pipe(
      Effect.catchTag("TurnedAway", (away) => tellTurnedAway(registry, away)),
      // Nothing listens there, or it stopped.
      Effect.ignore({ log: true }),
      Effect.ensuring(setConnected(registry, port, false)),
      Effect.andThen(Effect.sleep(retryDelay)),
      Effect.forever,
    );

/** Connects the app to the programs on this computer. */
function linkPrograms<R>(get: AtomContext, options: AssistantOptions<R>) {
  const code = get(assistantCodeAtom);
  if (!get(isAssistantAllowedAtom) || !code) return Effect.void;
  return Effect.forEach(BridgePorts, serveOn(get.registry, code, options), {
    concurrency: "unbounded",
    discard: true,
  });
}

/**
 * Connects the app, for as long as something mounts the atom that this is in
 * and the user allows it.
 */
export function linkAssistant<R>(
  get: AtomContext,
  options: AssistantOptions<R>,
): Effect.Effect<void, never, R> {
  const room = get(isAssistantReachingAtom)
    ? linkRoom(get.registry, options)
    : Effect.void;
  return Effect.andThen(
    changeState(get.registry, () => NoAssistant),
    Effect.all([linkPrograms(get, options), room], {
      concurrency: "unbounded",
      discard: true,
    }),
  ).pipe(Effect.provide(layerWebSocketConstructorGlobal));
}
