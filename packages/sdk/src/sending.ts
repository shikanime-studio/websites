import { Context, Schema } from "effect";
import { Rpc, RpcGroup, RpcMiddleware } from "effect/rpc";
import { NotAuthorized } from "./not-authorized";
import { TooFast } from "./too-fast";
import { NewTransfer, OpenedTransfer, TransferId } from "./transfer";

/**
 * What Transfert does for the other apps: sending files in someone's name.
 *
 * An app opens a transfer and says what will be in it, then puts each file in
 * its place at `fileUrl`: a file is larger than what fits in a call, so it goes
 * there as a plain stream of bytes. An app only ever sees the transfers that it
 * opened.
 */

export { NotAuthorized };

/** The live transfers of this person hold as much as they can. */
export class NoRoom extends Schema.TaggedError<NoRoom>()("NoRoom", {}) {}

/** The person that the app sends for, and the app. */
export class Sender extends Context.Service<
  Sender,
  { readonly userId: string; readonly app: string }
>()("@shikanime-studio/sdk/Sender") {}

/** Refuses an app that nobody allowed to send. */
export class SendingAccess extends RpcMiddleware.Service<
  SendingAccess,
  { provides: Sender }
>()("@shikanime-studio/sdk/SendingAccess", { error: NotAuthorized }) {}

/** Where Transfert answers the calls below. */
export const sendingPath = "/rpc/sending";

export class SendingRpcs extends RpcGroup.make(
  Rpc.make("open", {
    payload: NewTransfer,
    success: OpenedTransfer,
    error: Schema.Union([NoRoom, TooFast]),
  }),
  /** Nothing happens when it is gone already. */
  Rpc.make("revoke", { payload: { id: TransferId } }),
).middleware(SendingAccess) {}
