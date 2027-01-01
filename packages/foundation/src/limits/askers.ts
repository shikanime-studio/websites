import type { TokenKeys } from "@shikanime-studio/sdk/signed-token";
import type { Settings } from "@shikanime-studio/std";
import type { Asker } from "./api-limit";
import { assistantsOf, tokensOf } from "@shikanime-studio/sdk/caller";
import { getSessionCookie } from "better-auth/cookies";
import { constantTimeEqual, makeSignature } from "better-auth/crypto";
import { Effect } from "effect";
import { cookiePrefixOf } from "../auth/cookie-prefix";
import { revealed } from "../auth/server";

/** The ways an app knows who asks, to count how often they do. */

/**
 * Who is signed in, by the session that Better Auth signed. The database is not
 * asked, as this comes before each call: a session that has ended is still
 * counted here, and refused by what answers.
 */
export const bySession =
  ({ site, secret }: { site: string; secret: Settings.Secret }): Asker =>
  async (headers) => {
    const cookie = getSessionCookie(headers, {
      cookiePrefix: cookiePrefixOf(site),
    });
    const dot = cookie?.lastIndexOf(".") ?? -1;
    if (!cookie || dot < 1) return null;
    const token = cookie.slice(0, dot);
    const isOurs = constantTimeEqual(
      cookie.slice(dot + 1),
      await makeSignature(token, revealed(secret)),
    );
    return isOurs ? `session ${token}` : null;
  };

/** An assistant that asks in someone's name, whichever way it got in. */
export function byAssistant(
  options: Parameters<typeof assistantsOf>[0],
): Asker {
  const read = assistantsOf(options);
  return (headers) =>
    Effect.runPromise(
      Effect.map(
        read(headers),
        (caller) => caller && `app ${caller.app} ${caller.subject}`,
      ),
    );
}

/** An app that asks in someone's name, by the token that Accounts gave it. */
export function byToken(options: {
  accountsSite: string;
  site: string;
  keys?: TokenKeys;
}): Asker {
  const read = tokensOf(options);
  return (headers) =>
    Effect.runPromise(
      Effect.map(
        read(headers),
        (shown) => shown && `app ${shown.app} ${shown.subject}`,
      ),
    );
}
