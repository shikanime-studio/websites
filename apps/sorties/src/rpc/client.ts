import type { Locale } from "../schema";
import { createIsomorphicFn } from "@tanstack/react-start";
import { Effect, Layer } from "effect";
import {
  Fetch,
  layer as FetchHttpClientLayer,
} from "effect/http/FetchHttpClient";
import { Service as AtomRpcService } from "effect/reactivity/AtomRpc";
import { RpcClient, RpcSerialization } from "effect/rpc";
import { ApiError, group } from "./contract";

/** On the server nothing goes over the network, so that address leads nowhere. */
const rpcUrl =
  typeof window === "undefined" ? "http://server.invalid/rpc" : "/rpc";

/**
 * A deployed Worker can't reach itself through its own address, so on the
 * server a loader's call goes straight to the handlers.
 */
const rpcFetch = createIsomorphicFn()
  .server((): typeof fetch => async (input, init) => {
    const { handleRpc } = await import("./server");
    return handleRpc(new Request(input, init));
  })
  .client((): typeof fetch => (input, init) => fetch(input, init));

const protocol = RpcClient.layerProtocolHttp({ url: rpcUrl }).pipe(
  Layer.provideMerge(FetchHttpClientLayer),
  Layer.provideMerge(Layer.sync(Fetch, rpcFetch)),
  Layer.provideMerge(RpcSerialization.layerJson),
);

export const Client = AtomRpcService()("sorties/Rpc", {
  group,
  protocol,
});

const clientLayer = Layer.effect(
  Client,
  RpcClient.make(group, { flatten: true }),
).pipe(Layer.provide(protocol));

/** Imperative call for loaders, which run outside the React atom registry. */
export const runRpc = <A, E>(
  effect: Effect.Effect<A, E, unknown>,
): Promise<A> =>
  Effect.runPromise(
    Effect.scoped(
      (effect as Effect.Effect<A, E, never>).pipe(Effect.provide(clientLayer)),
    ),
  );

/** Flat client is callable by tag: c("tag", payload). */
export const getPublicProfile = (slug: string) =>
  runRpc(
    Effect.flatMap(Client, (client) => client("getPublicProfile", { slug })),
  );

export const getSharedSortie = (token: string) =>
  runRpc(
    Effect.flatMap(Client, (client) =>
      client("getSharedSortie", { token }),
    ),
  );

export const getSession = () =>
  runRpc(Effect.flatMap(Client, (client) => client("getSession", undefined)));

export const setUserPreferences = (locale: Locale) =>
  runRpc(
    Effect.flatMap(Client, (client) =>
      client("setUserPreferences", { locale }),
    ),
  );

/** Photo upload is multipart; RPC payloads are schema-encoded JSON, so this stays a plain route. */
export const uploadSortiePhoto = (id: number, file: File) => {
  const form = new FormData();
  form.append("file", file);
  return Effect.tryPromise({
    try: (signal) =>
      fetch(`/api/sorties/${String(id)}/photos`, {
        method: "POST",
        body: form,
        signal,
      }).then((res) => {
        if (!res.ok) {
          throw new ApiError({ message: res.statusText });
        }
      }),
    catch: (cause) =>
      cause instanceof ApiError
        ? cause
        : new ApiError({ message: "Upload failed" }),
  });
};
