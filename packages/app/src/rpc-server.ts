import type { Layer } from "effect";
import type { Rpc, RpcGroup } from "effect/rpc";
import { Effect } from "effect";
import { fromWeb, HttpServerRequest } from "effect/http/HttpServerRequest";
import { toWeb } from "effect/http/HttpServerResponse";
import { RpcSerialization, RpcServer } from "effect/rpc";

/** Answers one RPC request, whether it came over the network or from a loader. */
export function answerRpc<Rpcs extends Rpc.Any, E>(
  group: RpcGroup.RpcGroup<Rpcs>,
  handlers: Layer.Layer<
    Rpc.ToHandler<Rpcs> | Rpc.Middleware<Rpcs> | Rpc.ServicesServer<Rpcs>,
    E
  >,
  request: Request,
): Promise<Response> {
  return Effect.runPromise(
    Effect.gen(function* () {
      const handle = yield* RpcServer.toHttpEffect(group, {});
      return yield* handle;
    }).pipe(
      Effect.provide(handlers),
      Effect.provideService(HttpServerRequest, fromWeb(request)),
      Effect.provide(RpcSerialization.layerJson),
      Effect.scoped,
      Effect.map(toWeb),
    ),
  );
}
