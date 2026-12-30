import type { Rpc, RpcGroup, RpcSerialization } from "effect/rpc";
import type { WebSocketLike } from "effect/socket/Socket";
import { Deferred, Effect, Layer } from "effect";
import { unixPathAddress } from "effect/net/NetAddress";
import { RpcServer } from "effect/rpc";
import { fromWebSocket } from "effect/socket/Socket";
import { SocketServer } from "effect/socket/SocketServer";

/** Answers the calls of a group on one socket, until that closes. */
export const answerSocket = Effect.fnUntraced(function* <Rpcs extends Rpc.Any>({
  socket,
  group,
  handlers,
  serialization,
}: {
  readonly socket: WebSocketLike;
  readonly group: RpcGroup.RpcGroup<Rpcs>;
  readonly handlers: Layer.Layer<
    Rpc.ToHandler<Rpcs> | Rpc.Middleware<Rpcs> | Rpc.ServicesServer<Rpcs>
  >;
  readonly serialization: Layer.Layer<RpcSerialization.RpcSerialization>;
}) {
  const over = yield* Deferred.make<void>();
  const other = yield* fromWebSocket(Effect.succeed(socket));
  const server = Layer.succeed(SocketServer, {
    address: unixPathAddress("device"),
    run: (answer) =>
      answer(other).pipe(
        // The socket ends as it likes, and that is all there is to know.
        Effect.ignoreCause,
        Effect.ensuring(Deferred.succeed(over, undefined)),
        Effect.andThen(Effect.never),
      ),
  });
  const answering = RpcServer.layer(group).pipe(
    Layer.provide(handlers),
    Layer.provide(RpcServer.layerProtocolSocketServer),
    Layer.provide(server),
    Layer.provide(serialization),
  );
  // Its own: a call on one socket can open another, which would else share the
  // protocol of the first and never be heard.
  yield* Effect.provide(Deferred.await(over), answering, { local: true });
});
