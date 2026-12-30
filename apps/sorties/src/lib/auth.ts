import {
  accountsLinking,
  studioAuth,
  studioIdentity,
} from "@shikanime-studio/foundation/auth/server";
import { betterAuth } from "better-auth";
import { env } from "cloudflare:workers";
import * as schema from "../schema";
import {
  ACCOUNTS_SITE,
  FADE_SITE,
  GOOGLE_CLIENT_ID,
  SITE,
  TRANSFERT_SITE,
} from "./config";
import { createD1Database } from "./db";
import { FREE_BUSY_SCOPE } from "./scopes";

/**
 * The Accounts Center says who you are. Google is only ever linked to that,
 * to read a calendar: it never opens an account of its own.
 */
export function createAuth() {
  return betterAuth({
    ...studioAuth({
      db: createD1Database(),
      schema,
      secret: env.BETTER_AUTH_SECRET,
      site: SITE,
      accounts: {
        accountsSite: ACCOUNTS_SITE,
        clientId: "sorties",
        clientSecret: env.ACCOUNTS_CLIENT_SECRET,
        uses: {
          transfert: TRANSFERT_SITE,
          people: ACCOUNTS_SITE,
          "fade-project-making": FADE_SITE,
        },
      },
    }),
    account: {
      accountLinking: {
        ...accountsLinking,
        // The calendar may be in another Google account than the studio one.
        allowDifferentEmails: true,
      },
    },
    socialProviders: {
      google: {
        clientId: GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        scope: [FREE_BUSY_SCOPE],
        // A refresh token, or the calendar can only be read for an hour.
        accessType: "offline",
        // The chooser too: the calendar may be in another Google account.
        prompt: "select_account consent",
        disableSignUp: true,
      },
    },
  });
}

/** Who is asking this app. */
export const identity = studioIdentity(createAuth);
