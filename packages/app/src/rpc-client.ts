import type { Rpc, RpcGroup } from "effect/rpc";
import type { RpcClientError } from "effect/rpc/RpcClientError";
import { Effect, Layer } from "effect";
import {
  Fetch,
  layer as FetchHttpClientLayer,
} from "effect/http/FetchHttpClient";
import { Service as AtomRpcService } from "effect/reactivity/AtomRpc";
import { RpcClient, RpcSerialization } from "effect/rpc";

/** On the server nothing goes over the network, so that address leads nowhere. */
const rpcUrl =
  typeof window === "undefined" ? "http://server.invalid/rpc" : "/rpc";

/**
 * How an app's pages talk to its own server: `Client` for atoms, and `run` for
 * loaders, which are outside of them.
 *
 * A deployed Worker can't reach itself through its own address, so on the
 * server `send` has to go straight to the handlers. It carries no cookies
 * there: a loader that needs to know who is asking reads the request itself.
 */
export function studioRpc<const Id extends string, Rpcs extends Rpc.Any>(
  id: Id,
  group: RpcGroup.RpcGroup<Rpcs>,
  send: () => typeof fetch,
  /** What the group's middlewares need in the page: `Layer.empty` if nothing. */
  needs: Layer.Layer<Rpc.MiddlewareClient<Rpcs> | Rpc.ServicesClient<Rpcs>>,
) {
  type Protocol =
    | RpcClient.Protocol
    | Rpc.MiddlewareClient<Rpcs>
    | Rpc.ServicesClient<Rpcs>;
  type Calls = RpcClient.RpcClient.Flat<Rpcs, RpcClientError>;

  const protocol = RpcClient.layerProtocolHttp({ url: rpcUrl }).pipe(
    Layer.provideMerge(FetchHttpClientLayer),
    // Picked at the first call, as it differs on the server.
    Layer.provideMerge(Layer.sync(Fetch, send)),
    Layer.provideMerge(RpcSerialization.layerJson),
    Layer.merge(needs),
  );

  const Client = AtomRpcService()<Id, Rpcs, never, Protocol>(id, {
    group,
    protocol,
  });

  const run = <A, E>(use: (client: Calls) => Effect.Effect<A, E>): Promise<A> =>
    Effect.runPromise(
      RpcClient.make(group, { flatten: true }).pipe(
        Effect.flatMap((client) => use(client)),
        Effect.provide(protocol),
        Effect.scoped,
      ),
    );

  return { Client, run };
}
