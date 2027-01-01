import type { Duration, Scope } from "effect";
import type { WebSocketLike } from "effect/socket/Socket";
import type { Device, DeviceId } from "./contract";
import { Effect, Layer, Option, Schedule } from "effect";
import { RpcClient, RpcSerialization } from "effect/rpc";
import { RequestId } from "effect/rpc/RpcMessage";
import { fromWebSocket, Socket } from "effect/socket/Socket";
import { usualRing } from "../usual";
import { DeviceAway, doorCalls, roomCalls } from "./contract";

/**
 * Where the devices of one person meet. A device that lets others in keeps a
 * socket open to it, and says nothing on it but `Heartbeat`.
 */

/**
 * What a device says to be heard of, and what it hears back. It is a message
 * without a call in it, so whoever reads it has nothing to do, and a room can
 * leave the answer to its platform and sleep on.
 */
export const Heartbeat = "[]";

export interface Doors {
  /** The devices that are open now, each once. */
  readonly devices: () => readonly Device[];
  /** The socket of one of them, for one question. None when it is not there. */
  readonly socketOf: (
    device: DeviceId,
  ) => Effect.Effect<Option.Option<WebSocketLike>, never, Scope.Scope>;
  /** How long a page has to answer who rings. */
  readonly patience?: Duration.Input;
}

const askDoor = Effect.fnUntraced(function* (
  socket: WebSocketLike,
  offer: string,
  patience: Duration.Input,
) {
  const protocol = RpcClient.layerProtocolSocket({
    // The time to answer is counted here already.
    pingInterval: patience,
    retryPolicy: Schedule.recurs(0),
  }).pipe(
    Layer.provide(Layer.effect(Socket, fromWebSocket(Effect.succeed(socket)))),
    Layer.provide(RpcSerialization.layerJson),
  );
  return yield* RpcClient.make(doorCalls, {
    // Another device may ask at the same time, over the same socket.
    generateRequestId: () => RequestId(crypto.randomUUID()),
  }).pipe(
    Effect.flatMap((door) => door.open({ offer })),
    Effect.provide(protocol),
  );
});

/** Answers what the pages of this person ask their room. */
export const layerRoom = ({ devices, socketOf, patience = usualRing }: Doors) =>
  roomCalls.toLayer({
    devices: () => Effect.sync(devices),
    ring: Effect.fnUntraced(function* ({ device, offer }) {
      const socket = yield* socketOf(device);
      if (Option.isNone(socket)) return yield* new DeviceAway();
      return yield* askDoor(socket.value, offer, patience).pipe(
        Effect.timeout(patience),
        Effect.catchCause((cause) =>
          Effect.andThen(
            Effect.logWarning("A device did not answer", cause),
            Effect.fail(new DeviceAway()),
          ),
        ),
      );
    }, Effect.scoped),
  });
