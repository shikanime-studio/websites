import { SignedIn } from "@shikanime-studio/sdk/session";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";

/**
 * How a page of any app says to another app who is there, without that app
 * having to believe the page. Accounts knows them by its own cookies, and signs
 * who they are for that one app.
 */

/** Where Accounts answers the call below. */
export const introductionPath = "/rpc/introduction";

/** What an introduction is for. No app can ask people for it. */
export const introductionScope = "accounts.introduction";

/** The apps that people can be introduced to. */
export const IntroducedApp = Schema.Literals(["support"]);

/** Who someone is, as Accounts signs it. */
export const IntroducedSchema = Schema.Struct({
  sub: Schema.NonEmptyString,
  name: Schema.String,
  email: Schema.NonEmptyString,
});

export const IntroductionSchema = Schema.Struct({
  /** For the `Authorization` of one call, made right away. */
  token: Schema.NonEmptyString,
  /** Whom it is about: Accounts may know someone else than the page does. */
  email: Schema.String,
});

export class IntroductionRpcs extends RpcGroup.make(
  /** The app may then tell them its news, as after a first sign-in. */
  Rpc.make("introduce", {
    payload: { to: IntroducedApp },
    success: IntroductionSchema,
  }),
).middleware(SignedIn) {}
