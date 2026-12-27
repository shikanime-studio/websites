import { Layer } from "effect";
import {
  Fetch,
  layer as FetchHttpClientLayer,
} from "effect/http/FetchHttpClient";
import { RpcClient, RpcSerialization } from "effect/rpc";

/** How an app's pages talk to its own server. */
export function rpcProtocol({
  url = "/rpc",
  fetch: send = () => (input, init) => fetch(input, init),
}: {
  url?: string;
  /** Picked at the first call, as it may differ on the server. */
  fetch?: () => typeof fetch;
} = {}) {
  return RpcClient.layerProtocolHttp({ url }).pipe(
    Layer.provideMerge(FetchHttpClientLayer),
    Layer.provideMerge(Layer.sync(Fetch, send)),
    Layer.provideMerge(RpcSerialization.layerJson),
  );
}
