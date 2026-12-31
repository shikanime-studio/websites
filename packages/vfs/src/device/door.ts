import type { WebSocketLike } from "effect/socket/Socket";
import type { Vfs } from "../vfs";
import { Clock, Effect, Random, Scope } from "effect";
import { RpcSerialization } from "effect/rpc";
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
}

/** Often enough that no router forgets the connection. */
const Beat = "45 seconds";
/** A hidden page has its clock slowed down to once a minute. */
const Silence = 180_000;

/** Says that it is there, and ends when nobody hears that any more. */
const beat = (socket: WebSocketLike) =>
  Effect.gen(function* () {
    const clock = yield* Clock.Clock;
    let heardAt = clock.currentTimeMillisUnsafe();
    socket.addEventListener("message", () => {
      heardAt = clock.currentTimeMillisUnsafe();
    });
    while (clock.currentTimeMillisUnsafe() - heardAt < Silence) {
      yield* Effect.sleep(Beat);
      if (socket.readyState === 1) socket.send(Heartbeat);
    }
  });

/** One socket, until it is lost. Tells whether it was ever open. */
const keepOne = Effect.fnUntraced(function* (
  { connect, place, onState, answer = answerRing }: Door,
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
    beat(socket),
    answerSocket({
      ...{ socket, group: doorCalls, handlers },
      serialization: RpcSerialization.layerJson,
    }),
  );
  return wasOpen;
}, Effect.scoped);

/** Seconds until the next try, after one that did not even open. */
const Soonest = 1;
/** A room that stays away is not asked all day by every page that is open. */
const Latest = 300;

/**
 * Lets the other devices of a person read a place, for as long as this runs.
 * Who came in stays when only the room is lost.
 */
export const keepDoor = (door: Door): Effect.Effect<never> =>
  Effect.gen(function* () {
    const inside = yield* Effect.scope;
    for (let wait = Soonest; ; wait = Math.min(wait * 2, Latest)) {
      door.onState("opening");
      if (yield* keepOne(door, inside)) wait = Soonest;
      door.onState("closed");
      // Not all at once, when it was the room that went away.
      const early = yield* Random.next;
      yield* Effect.sleep(`${wait * (0.5 + early / 2)} seconds`);
    }
  }).pipe(
    Effect.scoped,
    Effect.ensuring(Effect.sync(() => door.onState("closed"))),
  );
