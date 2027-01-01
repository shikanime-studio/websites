import type { Rpc, RpcGroup } from "effect/rpc";
import type { RpcClientError } from "effect/rpc/RpcClientError";
import { effectTracing } from "@shikanime-studio/devtools/effect";
import { capacityIn } from "@shikanime-studio/std/out-of-capacity";
import { Effect, Layer } from "effect";
import { Fetch } from "effect/http/FetchHttpClient";
import { Service as AtomRpcService } from "effect/reactivity/AtomRpc";
import { RpcClient, RpcSerialization } from "effect/rpc";
import * as Copies from "./copies";
import { hearingClient } from "./hearing-client";

/** On the server nothing goes over the network, so that address leads nowhere. */
const ownUrl =
  typeof window === "undefined" ? "http://server.invalid/rpc" : "/rpc";

/** Calls that go to `url` with `send`, and what they need. */
const protocolOf = <Needs>(
  url: string,
  send: () => typeof fetch,
  needs: Layer.Layer<Needs>,
) =>
  RpcClient.layerProtocolHttp({ url }).pipe(
    // Its own: atoms share a layer that is the same, and with it the `send` of
    // whichever client was first on the page.
    Layer.provideMerge(Layer.fresh(hearingClient)),
    // Picked at the first call, as it differs on the server.
    Layer.provideMerge(Layer.sync(Fetch, send)),
    Layer.provideMerge(RpcSerialization.layerJson),
    Layer.merge(needs),
    Layer.merge(effectTracing),
  );

/**
 * How an app's pages talk to its own server: `Client` for atoms, `call` for
 * other effects, and `run` for loaders, which are outside of both. What a page
 * shows is read with `kept` and `runKept`, so that it is there without a
 * connection too.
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
  /** Where the calls go, for the server of another app. */
  url: string = ownUrl,
) {
  type Calls = RpcClient.RpcClient.Flat<Rpcs, RpcClientError>;

  const protocol = protocolOf(url, send, needs);
  const Client = AtomRpcService()<
    Id,
    Rpcs,
    never,
    Layer.Success<typeof protocol>
  >(id, { group, protocol });

  const call = <A, E>(
    use: (client: Calls) => Effect.Effect<A, E>,
  ): Effect.Effect<A, E> =>
    RpcClient.make(group, { flatten: true }).pipe(
      Effect.flatMap((client) => use(client)),
      Effect.provide(protocol),
      Effect.scoped,
    );

  const run = <A, E>(use: (client: Calls) => Effect.Effect<A, E>): Promise<A> =>
    // eslint-disable-next-line no-restricted-syntax -- a loader takes a promise
    Effect.runPromise(
      // A page is told only this much of an error of its loader.
      Effect.mapError(
        call(use),
        (error) => capacityIn(error, Date.now()) ?? error,
      ),
    );

  /** An atom that shows the copy on the device, then what the server says. */
  const kept = <A, E>(
    copy: Copies.Copy<A>,
    ask: (client: Calls) => Effect.Effect<A, E>,
  ) =>
    Client.runtime.atom(
      Copies.deviceFirst({ copy, ask: Effect.flatMap(Client, ask) }),
    );

  /** `run` for a loader, with the copy when the server does not answer. */
  const runKept = <A, E>(
    copy: Copies.Copy<A>,
    ask: (client: Calls) => Effect.Effect<A, E>,
  ): Promise<A> =>
    run((client) => Copies.deviceLast({ copy, ask: ask(client) }));

  return { Client, call, run, kept, runKept };
}

/**
 * What talks to another app, made once for each address that app has. An atom
 * `family` only holds on to atoms: what wraps several is soon forgotten and made
 * again, and then a change sends what the one before it did.
 */
export function onePerSite<A>(make: (site: string) => A): (site: string) => A {
  const made = new Map<string, A>();
  return (site) => {
    const known = made.get(site);
    if (known !== undefined) return known;
    const one = make(site);
    made.set(site, one);
    return one;
  };
}
