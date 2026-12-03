import type { DrizzleD1Database } from "drizzle-orm/d1";
import type { Schema } from "../schema";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { env } from "cloudflare:workers";
import * as schema from "../schema";
import { CALENDAR_SCOPES, GOOGLE_CLIENT_ID, SITE } from "./config";

/**
 * Google is the only provider. The reason is the product: availability is read
 * from Google Calendar, so the same consent has to carry the calendar scopes.
 * Asking for identity elsewhere and then for calendars would be two clicks for
 * no benefit.
 *
 * `accessType: "offline"` plus `prompt: "consent"` are what produce a refresh
 * token — without them a free/busy call works for one hour and then dies.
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
    // A browser cannot complete a Google consent in an automated check, so
    // development keeps the studio's own escape hatch: a password provider
    // compiled out of production builds.
    ...(import.meta.env.DEV
      ? {
          emailAndPassword: { enabled: true },
          trustedOrigins: ["http://localhost:3103"],
        }
      : {}),
    socialProviders: {
      google: {
        clientId: GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        scope: [...CALENDAR_SCOPES],
        accessType: "offline",
        prompt: "consent",
      },
    },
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
