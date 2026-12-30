import { Schema } from "effect";
import { Rpc, RpcGroup, RpcMiddleware } from "effect/rpc";
import { HandleSchema } from "./handle";
import { NotAuthorized } from "./not-authorized";
import { PersonId } from "./people";

/**
 * Who has which handle, for the server of an app that has pages at them. It
 * asks in its own name, as whoever opens such a page may not be signed in.
 */

/** Refuses who is not an app that may ask this. */
export class HandlesAccess extends RpcMiddleware.Service<HandlesAccess>()(
  "@shikanime-studio/app/HandlesAccess",
  { error: NotAuthorized },
) {}

/** Where Accounts answers the calls below. */
export const handlesPath = "/rpc/handles";

export class HandlesRpcs extends RpcGroup.make(
  /** Whose it is, or null while nobody has it. */
  Rpc.make("holderOf", {
    payload: { handle: HandleSchema },
    success: Schema.NullOr(PersonId),
  }),
  /** The handle of someone, or null while they have none. */
  Rpc.make("handleOf", {
    payload: { person: PersonId },
    success: Schema.NullOr(HandleSchema),
  }),
).middleware(HandlesAccess) {}
