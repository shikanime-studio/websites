import {
  AccountsAway,
  NotAllowed,
} from "@shikanime-studio/foundation/access/contract";
import { SignedIn } from "@shikanime-studio/sdk/session";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import {
  EmailLink,
  Recipient,
} from "@shikanime-studio/transfert-sdk/recipients";
import {
  LinkGone,
  NoRoom,
  OtherFiles,
  StudioFull,
} from "@shikanime-studio/transfert-sdk/sending";
import {
  NewTransfer,
  OpenedTransfer,
  TransferId,
} from "@shikanime-studio/transfert-sdk/transfer";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";

/** Where Fade's server answers its own pages about links of Transfert. */
export const transfertPath = "/rpc/transfert";

/** Transfert gave no answer. Why is in the logs. */
export class TransfertSilent extends Schema.TaggedError<TransfertSilent>()(
  "TransfertSilent",
  {},
) {}

const Unanswered = [NotAllowed, AccountsAway, TransfertSilent] as const;

/**
 * Sending photos with a link, without leaving Fade. The browser puts them in
 * Transfert itself, and asks the rest of Fade's server, which keeps the
 * permission.
 */
export class TransfertRpcs extends RpcGroup.make(
  /** Whether Fade may send for them, before anything is drawn. */
  Rpc.make("check", { error: Schema.Union([NotAllowed, AccountsAway]) }),
  Rpc.make("open", {
    payload: NewTransfer,
    success: OpenedTransfer,
    error: Schema.Union([
      ...Unanswered,
      NoRoom,
      StudioFull,
      TooFast,
      OtherFiles,
    ]),
  }),
  /** Emails a link, and says how it went for each address. */
  Rpc.make("email", {
    payload: { id: TransferId, ...EmailLink.fields },
    success: Schema.Array(Recipient),
    error: Schema.Union([...Unanswered, LinkGone]),
  }),
  /** Takes back a link that nobody got yet. */
  Rpc.make("revoke", {
    payload: { id: TransferId },
    error: Schema.Union(Unanswered),
  }),
).middleware(SignedIn) {}
