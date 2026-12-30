import { EmailLink, Recipient } from "@shikanime-studio/sdk/recipients";
import {
  LinkGone,
  NoRoom,
  OtherFiles,
  StudioFull,
} from "@shikanime-studio/sdk/sending";
import { SignedIn } from "@shikanime-studio/sdk/session";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import {
  NewTransfer,
  OpenedTransfer,
  TransferId,
} from "@shikanime-studio/sdk/transfer";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { NotConnected, TransfertAway } from "./failures";

/** Where the server of each app answers the calls below, for its own pages. */
export const sendPath = "/rpc/send";

const Silent = Schema.Union([NotConnected, TransfertAway]);

/**
 * What a page asks its own server to send files with Transfert. The server asks
 * Transfert in the name of who is signed in. The contents do not come by it:
 * the page puts them straight at Transfert.
 */
export class SendRpcs extends RpcGroup.make(
  /** Whether Transfert can be used for them, before anything is made ready. */
  Rpc.make("check", { error: Silent }),
  Rpc.make("open", {
    payload: NewTransfer,
    success: Schema.Struct({
      ...OpenedTransfer.fields,
      /** Where Transfert is. */
      site: Schema.String,
    }),
    error: Schema.Union([
      NoRoom,
      StudioFull,
      TooFast,
      OtherFiles,
      ...Silent.members,
    ]),
  }),
  Rpc.make("email", {
    payload: { id: TransferId, ...EmailLink.fields },
    success: Schema.Array(Recipient),
    error: Schema.Union([LinkGone, ...Silent.members]),
  }),
  Rpc.make("revoke", { payload: { id: TransferId }, error: Silent }),
).middleware(SignedIn) {}
