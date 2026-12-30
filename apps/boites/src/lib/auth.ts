import {
  accountsLinking,
  studioAuth,
  studioIdentity,
} from "@shikanime-studio/foundation/auth/server";
import { betterAuth } from "better-auth";
import { Effect, Option, Redacted } from "effect";
import * as schema from "../schema";
import { SITE } from "./config";
import { createD1Database } from "./db";
import { GoogleProvider, GoogleScope } from "./google/google-account";
import { findPerson } from "./person";
import { accountsClient, authSecret, googleClient } from "./secrets";
import { chooseStorage } from "./storages";

export const hasGoogle = () => Option.isSome(Effect.runSync(googleClient));

/** Who connects their Google Drive wants their new files there. */
async function keepInGoogle(account: {
  readonly providerId: string;
  readonly userId: string;
}) {
  if (account.providerId !== GoogleProvider) return;
  const db = createD1Database();
  const person = await findPerson(db, account.userId);
  if (person !== null) {
    await Effect.runPromise(chooseStorage({ db }, person, "google"));
  }
}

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
      accounts: accountsClient,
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
    databaseHooks: { account: { create: { after: keepInGoogle } } },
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
