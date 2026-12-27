import type { Language } from "@shikanime-studio/design/i18n/languages";
import type { DB } from "better-auth/adapters/drizzle";
import { i18n } from "@better-auth/i18n";
import { en, fr, ja } from "@better-auth/i18n/locales";
import { languageCookieName } from "@shikanime-studio/design/i18n/cookie";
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
    // Better Auth's own page is in English only. Every app has this one, which
    // is `SignInFailed`.
    onAPIError: { errorURL: `${site}/sign-in-failed` },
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

/**
 * Says why something was refused in the language chosen in any app of the
 * studio, else the one that the browser asks for, as the pages do.
 */
export const authWords = () =>
  i18n({
    translations: { en, fr, ja } satisfies Record<Language, unknown>,
    detection: ["cookie", "header"],
    localeCookie: languageCookieName,
  });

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
