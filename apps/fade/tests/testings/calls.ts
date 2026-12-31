import type { Rpc, RpcGroup } from "effect/rpc";
import { Effect, Layer } from "effect";
import { toWebHandler } from "effect/http/HttpEffect";
import { RpcSerialization, RpcServer } from "effect/rpc";

/** Not `answerRpc`, which asks Vite whether the devtools are on. */
export const answerCall = <Rpcs extends Rpc.Any>(
  group: RpcGroup.RpcGroup<Rpcs>,
  handlers: Layer.Layer<
    Rpc.ToHandler<Rpcs> | Rpc.Middleware<Rpcs> | Rpc.ServicesServer<Rpcs>
  >,
  request: Request,
  serialization = RpcSerialization.layerJson,
): Promise<Response> =>
  toWebHandler(
    Effect.gen(function* () {
      const services = yield* Layer.build(Layer.merge(handlers, serialization));
      const answer = yield* Effect.provide(
        RpcServer.toHttpEffect(group),
        services,
      );
      return yield* answer;
    }),
  )(request);
