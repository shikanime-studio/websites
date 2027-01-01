import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { AssistantOptions } from "./assistant-state";
import { serveRoom } from "@shikanime-studio/mcp";
import { Duration, Effect, Stream } from "effect";
import { usualRoom } from "../usual";
import { answeringWith, setConnected, toldBy } from "./assistant-state";
import { roomAddress } from "./room-address";

/** Keeping the app that is open in reach of assistants elsewhere. */

/**
 * The next time that the user comes to this tab. Of several, the one that they
 * used last answers, as it has open what they mean.
 */
const nextLook = Stream.suspend(() =>
  Stream.merge(
    Stream.fromEventListener(window, "focus"),
    Stream.fromEventListener(document, "visibilitychange"),
  ),
).pipe(
  Stream.filter(() => document.visibilityState === "visible"),
  Stream.take(1),
  Stream.runDrain,
);

/** Stays in the room, and comes back to it whenever the connection is lost. */
export const linkRoom = <R>(
  registry: AtomRegistry,
  options: AssistantOptions<R>,
) =>
  Effect.gen(function* () {
    const { beat, silence, soonest, latest } = usualRoom;
    const longest = Duration.toMillis(latest);
    const shortest = Duration.toMillis(soonest);
    let wait = shortest;
    while (true) {
      const isReplaced = yield* serveRoom({
        ...{ url: roomAddress(location.origin), beat, silence },
        tools: toldBy(registry, options),
        onOpen: Effect.andThen(
          Effect.sync(() => {
            wait = shortest;
          }),
          setConnected(registry, "room", true),
        ),
        answer: answeringWith(registry, options),
      }).pipe(
        Effect.as(false),
        Effect.catchTag("TurnedAway", () => Effect.succeed(true)),
        // The server can't be reached, or nobody is signed in.
        Effect.catch((error) =>
          Effect.as(Effect.logDebug("Out of the room:", error), false),
        ),
        Effect.ensuring(setConnected(registry, "room", false)),
      );
      if (isReplaced) {
        yield* nextLook;
        continue;
      }
      yield* Effect.sleep(wait);
      wait = Math.min(wait * 2, longest);
    }
  });
