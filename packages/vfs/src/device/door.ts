import type { WebSocketLike } from "effect/socket/Socket";
import type { Keeping } from "../usual";
import type { Vfs } from "../vfs";
import { Clock, Duration, Effect, Random, Scope } from "effect";
import { RpcSerialization } from "effect/rpc";
import { usualKeeping } from "../usual";
import { answerSocket } from "./answer-socket";
import { answerRing } from "./connection";
import { doorCalls } from "./contract";
import { Heartbeat } from "./room";

/** Whether others can find this device now. */
export type DoorState = "closed" | "open" | "opening";

export interface Door {
  /** The socket to the room. It is opened again whenever it was lost. */
  readonly connect: () => WebSocketLike;
  /** What others can read. */
  readonly place: typeof Vfs.Service;
  readonly onState: (state: DoorState) => void;
  /** Answers one who rings. By a connection between browsers, if not said. */
  readonly answer?: typeof answerRing;
  readonly keeping?: Keeping;
}

/** Says that it is there, and ends when nobody hears that any more. */
const beatOn = (socket: WebSocketLike, { beat, silence }: Keeping) =>
  Effect.gen(function* () {
    const longest = Duration.toMillis(silence);
    const clock = yield* Clock.Clock;
    let heardAt = clock.currentTimeMillisUnsafe();
    socket.addEventListener("message", () => {
      heardAt = clock.currentTimeMillisUnsafe();
    });
    while (clock.currentTimeMillisUnsafe() - heardAt < longest) {
      yield* Effect.sleep(beat);
      if (socket.readyState === 1) socket.send(Heartbeat);
    }
  });

/** One socket, until it is lost. Tells whether it was ever open. */
const keepOne = Effect.fnUntraced(function* (
  {
    connect,
    place,
    onState,
    answer = answerRing,
    keeping = usualKeeping,
  }: Door,
  inside: Scope.Scope,
) {
  const socket = yield* Effect.acquireRelease(Effect.sync(connect), (socket) =>
    Effect.sync(() => socket.close()),
  );
  let wasOpen = false;
  const opened = () => {
    wasOpen = true;
    onState("open");
  };
  socket.addEventListener("open", opened);
  if (socket.readyState === 1) opened();
  const handlers = doorCalls.toLayer({
    open: ({ offer }) => Scope.provide(answer(offer, place), inside),
  });
  yield* Effect.raceFirst(
    beatOn(socket, keeping),
    answerSocket({
      ...{ socket, group: doorCalls, handlers },
      serialization: RpcSerialization.layerJson,
    }),
  );
  return wasOpen;
}, Effect.scoped);

/**
 * Lets the other devices of a person read a place, for as long as this runs.
 * Who came in stays when only the room is lost.
 */
export const keepDoor = (door: Door): Effect.Effect<never> =>
  Effect.gen(function* () {
    const inside = yield* Effect.scope;
    const { keeping = usualKeeping } = door;
    const soonest = Duration.toMillis(keeping.soonest);
    const latest = Duration.toMillis(keeping.latest);
    for (let wait = soonest; ; wait = Math.min(wait * 2, latest)) {
      door.onState("opening");
      if (yield* keepOne(door, inside)) wait = soonest;
      door.onState("closed");
      // Not all at once, when it was the room that went away.
      const early = yield* Random.next;
      yield* Effect.sleep(wait * (0.5 + early / 2));
    }
  }).pipe(
    Effect.scoped,
    Effect.ensuring(Effect.sync(() => door.onState("closed"))),
  );
