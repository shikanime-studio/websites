import type { Duration, Scope } from "effect";
import type { DataChannel } from "./channel";
import { Effect, Layer, RcRef, Schedule, Semaphore, Stream } from "effect";
import { RpcClient } from "effect/rpc";
import { fromWebSocket, Socket } from "effect/socket/Socket";
import { Denied } from "../errors";
import { ownBytes } from "../parts";
import { asReadError, unavailable } from "../requests";
import { usualIdle } from "../usual";
import { Vfs } from "../vfs";
import { socketOf } from "./channel";
import { deviceCalls, DeviceRoot, layerDeviceSerialization } from "./contract";

/** The files of another device, as a place. */
export interface OpenDevice<E> {
  readonly vfs: typeof Vfs.Service;
  /** Connects to it, or says why that can't be. The place does so by itself. */
  readonly reach: Effect.Effect<void, E>;
}

/** The calls of a device over one channel, until that closes. */
const connect = Effect.fnUntraced(function* <E>(
  dial: Effect.Effect<DataChannel, E, Scope.Scope>,
) {
  const channel = yield* dial;
  const socket = Layer.effect(
    Socket,
    fromWebSocket(Effect.succeed(socketOf(channel))),
  );
  // A channel does not open again. Another one is dialed when it is needed.
  const protocol = yield* Layer.build(
    RpcClient.layerProtocolSocket({ retryPolicy: Schedule.recurs(0) }).pipe(
      Layer.provide([socket, layerDeviceSerialization]),
    ),
  );
  const api = yield* Effect.provide(RpcClient.make(deviceCalls), protocol);
  return { api, channel };
});

/** The connection to a device, made again when it was lost. */
const lineTo = Effect.fnUntraced(function* <E>(
  dial: Effect.Effect<DataChannel, E, Scope.Scope>,
  idle: Duration.Input,
) {
  const line = yield* RcRef.make({
    acquire: connect(dial),
    idleTimeToLive: idle,
  });
  // Else one would hang up what another has just dialed.
  const turn = yield* Semaphore.make(1);
  return RcRef.get(line).pipe(
    Effect.tap(({ channel }) =>
      channel.readyState === "open" ? Effect.void : RcRef.invalidate(line),
    ),
    Effect.flatMap((found) =>
      found.channel.readyState === "open"
        ? Effect.succeed(found)
        : RcRef.get(line),
    ),
    turn.withPermits(1),
  );
});

/** What a device lets another one do: look, and change nothing. */
const readOnly = <E>(
  connected: Effect.Success<ReturnType<typeof lineTo<E>>>,
) => {
  type Api = Effect.Success<typeof connected>["api"];
  const ask = <A, F>(use: (api: Api) => Effect.Effect<A, F>) =>
    connected.pipe(
      Effect.flatMap(({ api }) => use(api)),
      Effect.scoped,
      Effect.catchDefect((defect) => Effect.fail(unavailable(defect))),
      Effect.mapError(asReadError),
    );
  const refuse = () => Effect.fail(new Denied());
  return Vfs.from({
    abilities: { isShared: true, isOffline: false, isGuarded: true },
    root: DeviceRoot,
    list: (id) => ask((api) => api.list({ id })),
    stat: (id) => ask((api) => api.stat({ id })),
    read: (id, part) =>
      Stream.unwrap(
        Effect.map(connected, ({ api }) =>
          api.read({ id, ...(part && { part }) }),
        ),
      ).pipe(
        Stream.catchDefect((defect) => Stream.fail(unavailable(defect))),
        Stream.map(ownBytes),
        Stream.mapError(asReadError),
      ),
    create: refuse,
    replace: refuse,
    makeFolder: refuse,
    remove: refuse,
  });
};

/**
 * Another device of the same person, that is reached with `dial` when something
 * is asked, and again after the connection was lost. One that nobody uses stays
 * for as long as `idle`.
 */
export const openDevice = Effect.fnUntraced(function* <E>(
  dial: Effect.Effect<DataChannel, E, Scope.Scope>,
  { idle = usualIdle }: { readonly idle?: Duration.Input } = {},
) {
  const connected = yield* lineTo(dial, idle);
  return {
    vfs: readOnly(connected),
    reach: Effect.scoped(Effect.asVoid(connected)),
  } satisfies OpenDevice<E>;
});
