import type { DrizzleD1Database } from "drizzle-orm/d1";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { genericOAuth } from "better-auth/plugins";
import { env } from "cloudflare:workers";
import * as schema from "../schema";
import {
  ACCOUNTS_SITE,
  GOOGLE_CLIENT_ID,
  SITE,
} from "./config";
import { FREE_BUSY_SCOPE } from "./scopes";

/**
 * The Accounts Center says who you are. Google is only ever linked to that,
 * to read a calendar: it never opens an account of its own.
 */
export function createAuth(db: DrizzleD1Database<typeof schema>) {
  return betterAuth({
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema: {
        ...schema,
        rateLimit: schema.rateLimits,
      },
      usePlural: true,
    }),
    secret: env.BETTER_AUTH_SECRET,
    baseURL: SITE,
    // Signing in through the Accounts Center reuses the existing row when the
    // email matches, so sorties keep pointing at the same person.
    account: {
      accountLinking: {
        enabled: true,
        trustedProviders: ["accounts"],
        // The calendar may be in another Google account than the studio one.
        allowDifferentEmails: true,
      },
    },
    plugins: [
      genericOAuth({
        config: [
          {
            providerId: "accounts",
            discoveryUrl: `${ACCOUNTS_SITE}/api/auth/.well-known/openid-configuration`,
            clientId: "sorties",
            clientSecret: env.ACCOUNTS_CLIENT_SECRET,
            scopes: ["openid", "profile", "email"],
            pkce: true,
            // The Accounts Center session is the studio identity: signing out of
            // one app must not end it everywhere.
            disableProviderLogout: true,
          },
        ],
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
    // No browser test can get through the sign-in of another site. This is
    // left out of every build.
    ...(import.meta.env.DEV ? { emailAndPassword: { enabled: true } } : {}),
    advanced: {
      ipAddress: {
        ipAddressHeaders: ["cf-connecting-ip"],
      },
    },
    rateLimit: {
      window: 60,
      max: 100,
      storage: "database",
    },
  });
}
