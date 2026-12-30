import type {
  Details,
  DetailsChange,
} from "@shikanime-studio/app/sending/details";
import type {
  EmailLink,
  Recipient,
} from "@shikanime-studio/app/sending/recipients";
import type { ForApi } from "effect/http-api/HttpApiClient";
import type { TransferMeta, TransferRow } from "./contract";
import { Effect } from "effect";
import { FetchHttpClient, HttpClient, HttpClientRequest } from "effect/http";
import { HttpApiClient } from "effect/http-api";
import { TransfertApi } from "./contract";

export type { TransferRow };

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
  ));

function withClient<A>(
  f: (rpc: RawApi) => Effect.Effect<A, unknown, never>,
): Promise<A> {
  return rpc().then((c) => Effect.runPromise(f(c)));
}

export const client = {
  createTransfer: (input: {
    id: string;
    files: ReadonlyArray<{ readonly filename: string; readonly size: number }>;
    details?: Details | undefined;
    recipients?: readonly string[] | undefined;
  }): Promise<{ url: string; arrived: ReadonlyArray<number> }> =>
    withClient((rpc) => rpc.createTransfer({ payload: input })),
  getTransferMeta: (input: { id: string }): Promise<TransferMeta> =>
    withClient((rpc) => rpc.getTransferMeta({ params: input })),
  unlockTransfer: (id: string, password: string): Promise<void> =>
    withClient((rpc) =>
      rpc.unlockTransfer({ params: { id }, payload: { password } }),
    ),
  emailTransfer: (
    id: string,
    email: (typeof EmailLink)["Type"],
  ): Promise<readonly Recipient[]> =>
    withClient((rpc) => rpc.emailTransfer({ params: { id }, payload: email })),
  changeTransfer: (id: string, change: DetailsChange): Promise<void> =>
    withClient((rpc) =>
      rpc.changeTransfer({ params: { id }, payload: change }),
    ),
  listMyTransfers: (): Promise<Array<TransferRow>> =>
    withClient((rpc) => rpc.listMyTransfers()).then((rows) => [...rows]),
  markSeen: (): Promise<void> => withClient((rpc) => rpc.markSeen()),
  revokeTransfer: (id: string): Promise<void> =>
    withClient((rpc) => rpc.revokeTransfer({ params: { id } })).then(
      () => undefined,
    ),
};
