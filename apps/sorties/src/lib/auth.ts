import type { DrizzleD1Database } from "drizzle-orm/d1";
import {
  accountsLinking,
  accountsSignIn,
  authWords,
  studioAuth,
  testSignIn,
} from "@shikanime-studio/app/auth";
import { betterAuth } from "better-auth";
import { env } from "cloudflare:workers";
import * as schema from "../schema";
import { ACCOUNTS_SITE, GOOGLE_CLIENT_ID, SITE } from "./config";
import { FREE_BUSY_SCOPE } from "./scopes";

/**
 * The Accounts Center says who you are. Google is only ever linked to that,
 * to read a calendar: it never opens an account of its own.
 */
export function createAuth(db: DrizzleD1Database<typeof schema>) {
  return betterAuth({
    ...studioAuth({ db, schema, secret: env.BETTER_AUTH_SECRET, site: SITE }),
    ...testSignIn,
    account: {
      accountLinking: {
        ...accountsLinking,
        // The calendar may be in another Google account than the studio one.
        allowDifferentEmails: true,
      },
    },
    plugins: [
      authWords(),
      accountsSignIn({
        accountsSite: ACCOUNTS_SITE,
        clientId: "sorties",
        clientSecret: env.ACCOUNTS_CLIENT_SECRET,
      }),
    ],
    socialProviders: {
      google: {
        clientId: GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        scope: [FREE_BUSY_SCOPE],
        // A refresh token, or the calendar can only be read for an hour.
        accessType: "offline",
        prompt: "consent",
        disableSignUp: true,
      },
    },
  });
}
