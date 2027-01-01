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
  assistantReachAtom,
  changeState,
  NoAssistant,
  setConnected,
  toldBy,
} from "./assistant-state";
import { localKeyAtom } from "./local-key";
import { nextLook } from "./next-look";
import { linkRoom } from "./room-link";

/** Letting an assistant use the app that is open. */

export { assistantStateAtom, isAssistantHereAtom } from "./assistant-state";

/**
 * Before this tab tries the program again that sent it away. Going back at once
 * would have two tabs fight over it, so one that was replaced waits for its user.
 */
const afterTurnedAway = (
  registry: AtomRegistry,
  { reason }: Pick<TurnedAway, "reason">,
) =>
  reason === "replaced"
    ? nextLook
    : changeState(registry, () => ({ problem: reason }));

/** Serves the program on a port, whenever there is one. */
const serveOn =
  <R>(
    registry: AtomRegistry,
    key: string,
    { retryDelay = usualRetryDelay, ...options }: AssistantOptions<R>,
  ) =>
  (port: number) =>
    servePage({
      ...{ port, key },
      tools: toldBy(registry, options),
      onOpen: Effect.andThen(
        changeState(registry, () => ({ problem: null })),
        setConnected(registry, port, true),
      ),
      answer: answeringWith(registry, port, options),
    }).pipe(
      Effect.ensuring(setConnected(registry, port, false)),
      Effect.catchTag("TurnedAway", (away) => afterTurnedAway(registry, away)),
      // Nothing listens there, or it stopped.
      Effect.ignore({ log: true }),
      Effect.andThen(Effect.sleep(retryDelay)),
      Effect.forever,
    );

/** Connects the app to the programs on this computer. */
function linkPrograms<R>(get: AtomContext, options: AssistantOptions<R>) {
  // Looking on a device without a program has the browser ask for a permission.
  const key =
    get(assistantReachAtom) === "computer"
      ? get(localKeyAtom(options.accountsSite))
      : null;
  if (key === null) return Effect.void;
  return Effect.forEach(BridgePorts, serveOn(get.registry, key, options), {
    concurrency: "unbounded",
    discard: true,
  });
}

/**
 * Connects the app, for as long as something mounts the atom that this is in.
 * It is in reach both ways at once, and a program tries this computer first.
 */
export function linkAssistant<R>(
  get: AtomContext,
  options: AssistantOptions<R>,
): Effect.Effect<void, never, R> {
  const room =
    get(assistantReachAtom) === "nowhere"
      ? Effect.void
      : linkRoom(get.registry, options);
  return Effect.andThen(
    changeState(get.registry, () => NoAssistant),
    Effect.all([linkPrograms(get, options), room], {
      concurrency: "unbounded",
      discard: true,
    }),
  ).pipe(Effect.provide(layerWebSocketConstructorGlobal));
}
