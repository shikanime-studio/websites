import { copies, deviceFirst } from "@shikanime-studio/app/kept";
import { Effect, Schema } from "effect";
import { family, make, withReactivity } from "effect/reactivity/Atom";
import { client } from "../rpc/client";
import { TransferMetaSchema, TransferRowSchema } from "../rpc/contract";

/** What has to be read again after files are sent. */
export const transfersKey = "listMyTransfers";

/** What was sent and can still be downloaded. */
export const transfersAtom = make(
  deviceFirst({
    copy: copies.of([transfersKey], Schema.Array(TransferRowSchema)),
    ask: Effect.tryPromise(client.listMyTransfers),
    // Who is signed out has none, so every failure is one of the server.
    away: () => true,
  }),
).pipe(withReactivity([transfersKey]));

/** What is behind the link of this id. A link that is gone is an answer too. */
export const transferAtom = family((id: string) =>
  make(
    deviceFirst({
      copy: copies.of(["getTransferMeta", id], TransferMetaSchema),
      ask: Effect.tryPromise(() => client.getTransferMeta({ id })),
      away: () => true,
    }),
  ),
);
