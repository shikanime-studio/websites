import * as Copies from "@shikanime-studio/sdk/copies";
import {
  TransferMetaSchema,
  TransferRowSchema,
} from "@shikanime-studio/transfert-sdk/contract";
import { Schema } from "effect";
import {
  family,
  make,
  withReactivity,
  withServerValueInitial,
} from "effect/reactivity/Atom";
import { client } from "../rpc/client";

/** What has to be read again after files are sent. */
export const transfersKey = "listMyTransfers";

/** What was sent and can still be downloaded. */
export const transfersAtom = make(
  Copies.deviceFirst({
    copy: Copies.device.of([transfersKey], Schema.Array(TransferRowSchema)),
    ask: client.listMyTransfers,
    away: ({ _tag }) => _tag === "NoAnswer",
  }),
).pipe(withReactivity([transfersKey]));

/**
 * What is behind the link of this id. A link that is gone is an answer too.
 *
 * The server can't ask, so what it draws waits for an answer, as the page does
 * when it starts.
 */
export const transferAtom = family((id: string) =>
  make(
    Copies.deviceFirst({
      copy: Copies.device.of(["getTransferMeta", id], TransferMetaSchema),
      ask: client.getTransferMeta(id),
      away: ({ _tag }) => _tag === "NoAnswer",
    }),
  ).pipe(withServerValueInitial),
);
