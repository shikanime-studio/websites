import type { TransferRow } from "@shikanime-studio/transfert-sdk/contract";
import type {
  Details,
  DetailsChange,
} from "@shikanime-studio/transfert-sdk/details";
import type { EmailLink } from "@shikanime-studio/transfert-sdk/recipients";
import type { ForApi } from "effect/http-api/HttpApiClient";
import { NoAnswer } from "@shikanime-studio/foundation/sending/failures";
import {
  Refused,
  TransfertApi,
} from "@shikanime-studio/transfert-sdk/contract";
import { Effect, Schema } from "effect";
import { FetchHttpClient, HttpClient, HttpClientRequest } from "effect/http";
import { HttpApiClient } from "effect/http-api";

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

type Refusal = (typeof Refused)["Type"];
const isRefused = Schema.is(Refused);
const isRefusal = <E>(error: E): error is Extract<E, Refusal> =>
  isRefused(error);

/** What the server refused keeps its type. The rest is that it gave no answer. */
const ask = <A, E>(
  use: (api: RawApi) => Effect.Effect<A, E>,
): Effect.Effect<A, Extract<E, Refusal> | NoAnswer> =>
  Effect.flatMap(Effect.promise(rpc), use).pipe(
    Effect.mapError((error) =>
      isRefusal(error) ? error : new NoAnswer({ cause: error }),
    ),
  );

export const client = {
  createTransfer: (input: {
    id: string;
    files: ReadonlyArray<{ readonly filename: string; readonly size: number }>;
    details?: Details | undefined;
    recipients?: readonly string[] | undefined;
  }) => ask((rpc) => rpc.createTransfer({ payload: input })),
  getTransferMeta: (id: string) =>
    ask((rpc) => rpc.getTransferMeta({ params: { id } })),
  unlockTransfer: (id: string, password: string) =>
    ask((rpc) => rpc.unlockTransfer({ params: { id }, payload: { password } })),
  emailTransfer: (id: string, email: (typeof EmailLink)["Type"]) =>
    ask((rpc) => rpc.emailTransfer({ params: { id }, payload: email })),
  changeTransfer: (id: string, change: DetailsChange) =>
    ask((rpc) => rpc.changeTransfer({ params: { id }, payload: change })),
  listMyTransfers: ask((rpc) => rpc.listMyTransfers()),
  markSeen: ask((rpc) => rpc.markSeen()),
  /** Deletes a link of who is signed in, with its files. */
  revokeTransfer: (id: string) =>
    ask((rpc) => rpc.revokeTransfer({ params: { id } })),
};
