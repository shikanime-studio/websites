import { Layer } from "effect";
import { layer as FetchHttpClientLayer } from "effect/http/FetchHttpClient";
import { Service as AtomRpcService } from "effect/reactivity/AtomRpc";

import { RpcClient, RpcSerialization } from "effect/rpc";
import { group } from "./contract";

const protocol = RpcClient.layerProtocolHttp({ url: "/rpc" }).pipe(
  Layer.provideMerge(FetchHttpClientLayer),
  Layer.provideMerge(RpcSerialization.layerJson),
);

export const Client = AtomRpcService()("accounts/Rpc", {
  group,
  protocol,
});

export const authorizedClientsAtom = Client.query(
  "listAuthorizedClients",
  undefined,
);

/** Imperative / SSR call over the same /rpc HTTP batch protocol. */
export async function callRpc<T>(
  tag: string,
  payload?: unknown,
  headers?: Headers,
): Promise<T> {
  if (import.meta.env.SSR) {
    const handlers = await import("./handlers");
    switch (tag) {
      case "isSignedIn":
        return (await handlers.isSignedInFor(headers ?? new Headers())) as T;
      case "requireSession":
        return (await handlers.requireSessionFor(
          headers ?? new Headers(),
        )) as T;
      case "listAuthorizedClients":
        return (await handlers.listAuthorizedClientsFor(
          headers ?? new Headers(),
        )) as T;
      case "revokeClientAccess": {
        const { clientId } = payload as { clientId: string };
        return (await handlers.revokeClientAccessFor(
          clientId,
          headers ?? new Headers(),
        )) as T;
      }
      default:
        throw new Error(`Unknown RPC tag: ${tag}`);
    }
  }
  const res = await fetch("/rpc", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify([
      { _tag: "Request", id: 1, tag, payload: payload ?? null, headers: [] },
    ]),
  });
  const batch = (await res.json()) as Array<{
    exit?: { _tag?: string; value?: unknown; failure?: unknown };
  }>;
  const exit = batch[0]?.exit;
  if (exit?._tag === "Success") {
    return exit.value as T;
  }
  throw new Error(
    `RPC ${tag} failed: ${JSON.stringify(exit?.failure ?? exit)}`,
  );
}
