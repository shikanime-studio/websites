import type {
  Details,
  DetailsChange,
} from "@shikanime-studio/transfert-sdk/details";
import type { EmailLink } from "@shikanime-studio/transfert-sdk/recipients";
import type { RpcGroup } from "effect/rpc";
import { NoAnswer } from "@shikanime-studio/foundation/sending/failures";
import { askApp } from "@shikanime-studio/sdk/ask";
import { TransfertRpcs } from "@shikanime-studio/transfert-sdk/contract";
import { Effect } from "effect";
import { PAGE_POLICY } from "../lib/config";

type Calls = RpcGroup.Rpcs<typeof TransfertRpcs>;

const ask = <A, E>(use: Parameters<typeof askApp<Calls, A, E>>[2]) =>
  askApp(
    TransfertRpcs,
    { url: "/rpc", within: PAGE_POLICY.answersWithin },
    use,
  );

const silence = {
  AppAway: (cause: unknown) => new NoAnswer({ cause }),
  RpcClientError: (cause: unknown) => new NoAnswer({ cause }),
};

/** What the pages ask of the server about links. */
export const client = {
  createTransfer: (input: {
    id: string;
    files: ReadonlyArray<{ readonly filename: string; readonly size: number }>;
    details?: Details | undefined;
    recipients?: readonly string[] | undefined;
  }) =>
    ask((server) => server.createTransfer(input)).pipe(
      Effect.catchTags(silence),
    ),
  getTransferMeta: (id: string) =>
    ask((server) => server.getTransferMeta({ id })).pipe(
      Effect.catchTags(silence),
    ),
  unlockTransfer: (id: string, password: string) =>
    ask((server) => server.unlockTransfer({ id, password })).pipe(
      Effect.catchTags(silence),
    ),
  emailTransfer: (id: string, email: (typeof EmailLink)["Type"]) =>
    ask((server) => server.emailTransfer({ id, ...email })).pipe(
      Effect.catchTags(silence),
    ),
  changeTransfer: (id: string, change: DetailsChange) =>
    ask((server) => server.changeTransfer({ id, change })).pipe(
      Effect.catchTags(silence),
    ),
  listMyTransfers: ask((server) => server.listMyTransfers()).pipe(
    Effect.catchTags(silence),
  ),
  markSeen: ask((server) => server.markSeen()).pipe(Effect.catchTags(silence)),
  /** Deletes a link of who is signed in, with its files. */
  revokeTransfer: (id: string) =>
    ask((server) => server.revokeTransfer({ id })).pipe(
      Effect.catchTags(silence),
    ),
};
