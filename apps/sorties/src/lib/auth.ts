import type { DrizzleD1Database } from "drizzle-orm/d1";
import type { Schema } from "../schema";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { genericOAuth } from "better-auth/plugins";
import { env } from "cloudflare:workers";
import * as schema from "../schema";
import { ACCOUNTS_SITE, CALENDAR_SCOPES, GOOGLE_CLIENT_ID, SITE } from "./config";

/**
 * Two providers, one identity.
 *
 * `accounts` is who you are — the studio Accounts Center, exactly as hikari and
 * reiya do it. `google` is a capability, not an identity: it is linked after
 * sign-in purely to read free/busy and write the final event.
 *
 * The important flag is `disableSignUp` on Google. Linking a calendar must
 * never mint a second user; if the Google profile is unknown to sorties it is
 * still the same person, and a fresh account row would split their sorties in
 * two.
 */
export function createAuth(db: DrizzleD1Database<Schema>) {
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
            // The Accounts Center session is the studio identity: signing out
            // of one app must not end it everywhere.
            disableProviderLogout: true,
          },
        ],
      }),
    ],
    socialProviders: {
      google: {
        clientId: GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        scope: [...CALENDAR_SCOPES],
        accessType: "offline",
        prompt: "consent",
        // Never a sign-in path: only `linkSocial` reaches this provider.
        disableSignUp: true,
      },
    },
    // A browser cannot complete a Google consent in an automated check, so
    // development keeps the studio's own escape hatch: a password provider
    // compiled out of production builds.
    ...(import.meta.env.DEV
      ? {
          emailAndPassword: { enabled: true },
          trustedOrigins: ["http://localhost:3103"],
        }
      : {}),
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
