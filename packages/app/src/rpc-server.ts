import type { Rpc, RpcGroup } from "effect/rpc";
import { effectTracing } from "@shikanime-studio/devtools/effect";
import { Effect, Layer } from "effect";
import { toWebHandler } from "effect/http/HttpEffect";
import { RpcSerialization, RpcServer } from "effect/rpc";

/**
 * Answers one RPC request, whether it came over the network or from a loader.
 * What the handlers' layer says of logs and traces holds for all of it.
 */
export function answerRpc<Rpcs extends Rpc.Any, E>(
  group: RpcGroup.RpcGroup<Rpcs>,
  handlers: Layer.Layer<
    Rpc.ToHandler<Rpcs> | Rpc.Middleware<Rpcs> | Rpc.ServicesServer<Rpcs>,
    E
  >,
  request: Request,
  /** The same as the client has: another one for calls with files in them. */
  serialization = RpcSerialization.layerJson,
): Promise<Response> {
  const answer = Effect.gen(function* () {
    // What answers lives until the last byte is sent, and not only until the
    // first: a file goes out while it is read.
    // The devtools come last: when asked for, they show what the handlers do.
    const services = yield* Layer.build(
      Layer.mergeAll(handlers, serialization, effectTracing),
    );
    return yield* Effect.provide(
      Effect.flatten(RpcServer.toHttpEffect(group, {})),
      services,
    );
  });
  return toWebHandler(answer)(request);
}
