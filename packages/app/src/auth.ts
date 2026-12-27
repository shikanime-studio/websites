import type { DB } from "better-auth/adapters/drizzle";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { genericOAuth } from "better-auth/plugins";

/** What a sign-in server of the studio is told, whichever way people sign in. */
export function studioAuth<Schema extends { rateLimits: unknown }>({
  db,
  schema,
  secret,
  site,
}: {
  db: DB;
  schema: Schema;
  secret: string;
  site: string;
}) {
  return {
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema: {
        ...schema,
        rateLimit: schema.rateLimits,
      },
      usePlural: true,
    }),
    secret,
    baseURL: site,
    advanced: {
      ipAddress: {
        ipAddressHeaders: ["cf-connecting-ip"],
      },
    },
    rateLimit: {
      window: 60,
      max: 100,
      storage: "database" as const,
    },
  };
}

/** Lets people into an app with their account of the Accounts Center. */
export function accountsSignIn({
  accountsSite,
  clientId,
  clientSecret,
}: {
  accountsSite: string;
  clientId: string;
  clientSecret: string;
}) {
  return genericOAuth({
    config: [
      {
        providerId: "accounts",
        discoveryUrl: `${accountsSite}/api/auth/.well-known/openid-configuration`,
        clientId,
        clientSecret,
        scopes: ["openid", "profile", "email"],
        pkce: true,
        // The Accounts Center session is the studio identity: signing out of
        // one app must not end it everywhere.
        disableProviderLogout: true,
      },
    ],
  });
}

/**
 * Signing in through the Accounts Center reuses the row of the same email, so
 * that what someone made stays theirs.
 */
export const accountsLinking = {
  enabled: true,
  trustedProviders: ["accounts"],
};

/**
 * Browser tests need real people without Google or the Accounts Center. In
 * development only: it is left out of every build.
 */
export const testSignIn = import.meta.env.DEV
  ? { emailAndPassword: { enabled: true } }
  : {};
