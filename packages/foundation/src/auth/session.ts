import { Context, Schema } from "effect";
import { RpcMiddleware } from "effect/rpc";

/** Someone with a studio account, as every app knows them. */
export const StudioUserSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  email: Schema.String,
  image: Schema.NullOr(Schema.String),
});
export type StudioUser = (typeof StudioUserSchema)["Type"];

/** What Better Auth says of someone, down to what every app needs. */
export const studioUserOf = ({
  id,
  name,
  email,
  image = null,
}: Omit<StudioUser, "image"> & {
  image?: string | null | undefined;
}): StudioUser => ({ id, name, email, image });

/** Only who is signed in may ask for this. */
export class NotSignedIn extends Schema.TaggedError<NotSignedIn>()(
  "NotSignedIn",
  {},
  { httpApiStatus: 401 },
) {}

/** Who is asking, in what answers a call behind `SignedIn`. */
export class CurrentUser extends Context.Service<CurrentUser, StudioUser>()(
  "@shikanime-studio/foundation/CurrentUser",
) {}

/** Refuses a call from who is not signed in, before the app answers it. */
export class SignedIn extends RpcMiddleware.Service<
  SignedIn,
  { provides: CurrentUser }
>()("@shikanime-studio/foundation/SignedIn", { error: NotSignedIn }) {}

/** Who is asking behind `Visited`, or null for someone passing by. */
export class Visitor extends Context.Service<Visitor, StudioUser | null>()(
  "@shikanime-studio/foundation/Visitor",
) {}

/** Lets anyone call, and says who they are when that is known. */
export class Visited extends RpcMiddleware.Service<
  Visited,
  { provides: Visitor }
>()("@shikanime-studio/foundation/Visited") {}
