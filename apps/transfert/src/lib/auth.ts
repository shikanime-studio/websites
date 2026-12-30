import {
  accountsLinking,
  studioAuth,
  studioIdentity,
} from "@shikanime-studio/foundation/auth/server";
import { betterAuth } from "better-auth";
import { env } from "cloudflare:workers";
import * as schema from "../schema";
import { ACCOUNTS_SITE, FADE_SITE, SITE } from "./config";
import { createD1Database } from "./db";
import { GoogleScope } from "./drive/drive-host";

/** Transfert as Google knows it, where that was set up. */
function googleClient() {
  const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret } =
    env;
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

export const hasGoogle = () => googleClient() !== null;

/**
 * The Accounts Center says who you are. Google is only ever linked to that, to
 * keep files in a Google Drive: it never opens an account of its own.
 */
export function createAuth() {
  const google = googleClient();
  return betterAuth({
    ...studioAuth({
      db: createD1Database(),
      schema,
      secret: env.BETTER_AUTH_SECRET,
      site: SITE,
      accounts: {
        accountsSite: ACCOUNTS_SITE,
        clientId: "transfert",
        clientSecret: env.ACCOUNTS_CLIENT_SECRET,
        // Fade says who may open the folder of a project.
        uses: { "fade-projects": FADE_SITE },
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
            ...google,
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
