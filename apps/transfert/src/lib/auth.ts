import {
  accountsLinking,
  studioAuth,
  studioIdentity,
} from "@shikanime-studio/foundation/auth/server";
import { betterAuth } from "better-auth";
import { Effect, Option, Redacted } from "effect";
import * as schema from "../schema";
import { BOITES_SITE, FADE_SITE, SITE } from "./config";
import { createD1Database } from "./db";
import { GoogleScope } from "./drive/drive-host";
import { accountsClient, authSecret, googleClient } from "./secrets";

export const hasGoogle = () => Option.isSome(Effect.runSync(googleClient));

/**
 * The Accounts Center says who you are. Google is only ever linked to that, to
 * keep files in a Google Drive: it never opens an account of its own.
 */
export function createAuth() {
  const google = Option.getOrNull(Effect.runSync(googleClient));
  return betterAuth({
    ...studioAuth({
      db: createD1Database(),
      schema,
      secret: authSecret,
      site: SITE,
      accounts: {
        ...accountsClient,
        // Fade says who may open the folder of a project.
        uses: { "fade-projects": FADE_SITE, files: BOITES_SITE },
      },
    }),
    account: {
      // The permission for a Google Drive lasts, so a copy of the database must
      // not be enough to use it.
      encryptOAuthTokens: true,
      accountLinking: {
        ...accountsLinking,
        // The drive may be of another Google account than the studio one.
        allowDifferentEmails: true,
      },
    },
    socialProviders: google
      ? {
          google: {
            clientId: google.clientId,
            clientSecret: Redacted.value(google.clientSecret),
            scope: [GoogleScope],
            // A refresh token, or the files can only be read for an hour.
            accessType: "offline",
            prompt: "select_account consent",
            disableSignUp: true,
          },
        }
      : {},
  });
}

/** Who is asking this app. */
export const identity = studioIdentity(createAuth);
