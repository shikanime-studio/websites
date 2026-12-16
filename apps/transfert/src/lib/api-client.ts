import type { ForApi } from "effect/http-api/HttpApiClient";
import type { SessionUser, TransferRow } from "./contract";
import { Effect } from "effect";
import { FetchHttpClient, HttpClient, HttpClientRequest } from "effect/http";
import { HttpApiClient } from "effect/http-api";
import { TransfertApi } from "./contract";

export type { SessionUser, TransferRow };

type RawApi = ForApi<typeof TransfertApi>;

let rpcPromise: Promise<RawApi> | null = null;

const rpc = (): Promise<RawApi> =>
  (rpcPromise ??= Effect.runPromise(
    Effect.provide(
      HttpApiClient.make(TransfertApi, {
        baseUrl: "",
        transformClient: HttpClient.mapRequest((request) =>
          request.url.startsWith("http")
            ? request
            : HttpClientRequest.setUrl(
                new URL(
                  `/api${request.url}`,
                  window.location.origin,
                ).toString(),
              )(request),
        ),
      }),
      FetchHttpClient.layer,
    ),
  ) as Promise<RawApi>);

function withClient<A>(
  f: (rpc: RawApi) => Effect.Effect<A, unknown, never>,
): Promise<A> {
  return rpc().then((c) => Effect.runPromise(f(c)) as Promise<A>);
}

export const client = {
  getSession: (): Promise<SessionUser | null> =>
    withClient((rpc) => rpc.getSession()),
  createTransfer: (input: {
    files: Array<{ filename: string; size: number }>;
  }): Promise<{ url: string }> =>
    withClient((rpc) =>
      rpc.createTransfer({
        payload: { files: [...input.files] },
      }),
    ),
  getTransferMeta: (input: {
    id: string;
  }): Promise<{
    files: ReadonlyArray<{
      readonly id: string;
      readonly filename: string;
      readonly size: number;
      readonly image: boolean;
    }>;
    live: boolean;
  }> => withClient((rpc) => rpc.getTransferMeta({ params: input })),
  listMyTransfers: (): Promise<Array<TransferRow>> =>
    withClient((rpc) => rpc.listMyTransfers()).then((rows) => [...rows]),
  markSeen: (): Promise<void> => withClient((rpc) => rpc.markSeen()),
  revokeTransfer: (id: string): Promise<void> =>
    withClient((rpc) => rpc.revokeTransfer({ params: { id } })).then(
      () => undefined,
    ),
};
