import type { AccountsClient } from "@shikanime-studio/sdk/accounts-client";
import type { Duration } from "effect";
import { askApp } from "@shikanime-studio/sdk/ask";
import { readSigned } from "@shikanime-studio/sdk/signed-token";
import { Effect, Option, Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { usualEnding } from "./usual";

/**
 * Signing out of one app signs out of all. The app asks Accounts to end the
 * session that its own came from, and Accounts tells every app that has one of
 * it, as OpenID Connect's Back-Channel Logout says.
 */

/** Where Accounts answers the call below. */
export const sessionEndPath = "/rpc/session-end";

/** A session of Accounts. Nobody can guess one, and only its apps know it. */
export const AccountsSession = Schema.String.check(
  Schema.isMinLength(16),
  Schema.isMaxLength(128),
);

export class SessionEndRpcs extends RpcGroup.make(
  /** Ends it everywhere. One that is over already is no mistake. */
  Rpc.make("endSession", {
    payload: { session: AccountsSession },
    success: Schema.Void,
  }),
) {}

/** Ends a session of Accounts, and with it those of every app. */
export const endSession = (
  { accountsSite }: Pick<AccountsClient, "accountsSite">,
  session: string,
  within: Duration.Input = usualEnding,
) =>
  askApp(
    SessionEndRpcs,
    { url: `${accountsSite}${sessionEndPath}`, within },
    (accounts) => accounts.endSession({ session }),
  );

const Origin = Schema.Struct({ sid: AccountsSession });
const readOrigin = Schema.decodeUnknownOption(
  Schema.StringFromBase64Url.pipe(
    Schema.decodeTo(Schema.fromJsonString(Origin)),
  ),
);

/**
 * The session of Accounts that an identity token came from, or null when it
 * does not say. Only for one that was checked when it came.
 */
export const sessionOf = (idToken: string): string | null =>
  Option.match(readOrigin(idToken.split(".")[1]), {
    onNone: () => null,
    onSome: ({ sid }) => sid,
  });

const readEnded = Schema.decodeUnknownOption(
  Schema.Struct({
    ...Origin.fields,
    events: Schema.Struct({
      "http://schemas.openid.net/event/backchannel-logout": Schema.Struct({}),
    }),
  }),
);

/** The session that Accounts tells this app is over, or null for other words. */
export const endedSession = (
  token: string,
  { accountsSite, clientId }: Pick<AccountsClient, "accountsSite" | "clientId">,
) =>
  Effect.map(
    readSigned(token, { accountsSite, audience: clientId, typ: "logout+jwt" }),
    (said) =>
      Option.match(readEnded(said), {
        onNone: () => null,
        onSome: ({ sid }) => sid,
      }),
  );
