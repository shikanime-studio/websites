import { Context, Schema } from "effect";
import {
  HttpApi,
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiMiddleware,
} from "effect/http-api";
import { NewTransfer, OpenedTransfer, TransferId } from "./transfer";

/**
 * What Transfert does for the other apps: sending files in someone's name.
 *
 * An app opens a transfer and says what will be in it, then puts each file in
 * its place at `fileUrl`. It only ever sees the transfers that it opened.
 */

/** The token is missing or old, or does not allow this. */
export class NotAuthorized extends Schema.TaggedError<NotAuthorized>()(
  "NotAuthorized",
  {},
  { httpApiStatus: 401 },
) {}

/** The live transfers of this person hold as much as they can. */
export class NoRoom extends Schema.TaggedError<NoRoom>()(
  "NoRoom",
  {},
  { httpApiStatus: 507 },
) {}

/** The person that the app sends for, and the app. */
export class Sender extends Context.Service<
  Sender,
  { readonly userId: string; readonly app: string }
>()("@shikanime-studio/app/Sender") {}

/** Refuses an app that nobody allowed to send. */
export class SendingAccess extends HttpApiMiddleware.Service<
  SendingAccess,
  { provides: Sender }
>()("@shikanime-studio/app/SendingAccess", { error: NotAuthorized }) {}

export class SendingGroup extends HttpApiGroup.make("sending", {
  topLevel: true,
})
  .add(
    HttpApiEndpoint.post("open", "/transfers", {
      payload: NewTransfer,
      success: OpenedTransfer,
      error: NoRoom,
    }),
    /** Nothing happens when it is gone already. */
    HttpApiEndpoint.delete("revoke", "/transfers/:id", {
      params: { id: TransferId },
    }),
  )
  .middleware(SendingAccess) {}

export class SendingApi extends HttpApi.make("sending")
  .add(SendingGroup)
  .prefix("/api/sending") {}
