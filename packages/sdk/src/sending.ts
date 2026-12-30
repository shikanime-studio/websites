import { Context, Schema } from "effect";
import { Rpc, RpcGroup, RpcMiddleware } from "effect/rpc";
import { NotAuthorized } from "./not-authorized";
import { EmailLink, Recipient } from "./recipients";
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

/** The transfers of everyone together do, so removing some may not help. */
export class StudioFull extends Schema.TaggedError<StudioFull>()(
  "StudioFull",
  {},
) {}

/** The link has other files behind it than those that are asked for now. */
export class OtherFiles extends Schema.TaggedError<OtherFiles>()(
  "OtherFiles",
  {},
) {}

/** The link was revoked, its time is over, or this app never made it. */
export class LinkGone extends Schema.TaggedError<LinkGone>()(
  "LinkGone",
  {},
  { httpApiStatus: 404 },
) {}

/** The person that the app sends for, and the app. */
export class Sender extends Context.Service<
  Sender,
  {
    /** By their id in Transfert. */
    readonly userId: string;
    /** By their id in Accounts. */
    readonly subject: string;
    readonly app: string;
  }
>()("@shikanime-studio/foundation/Sender") {}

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
    error: Schema.Union([NoRoom, StudioFull, TooFast, OtherFiles]),
  }),
  /** Emails a link, and says how it went for each address. */
  Rpc.make("email", {
    payload: { id: TransferId, ...EmailLink.fields },
    success: Schema.Array(Recipient),
    error: LinkGone,
  }),
  /** Nothing happens when it is gone already. */
  Rpc.make("revoke", { payload: { id: TransferId } }),
).middleware(SendingAccess) {}
