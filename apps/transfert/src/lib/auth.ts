import {
  accountsLinking,
  studioAuth,
  studioIdentity,
} from "@shikanime-studio/foundation/auth/server";
import { betterAuth } from "better-auth";
import * as schema from "../schema";
import { BOITES_SITE, SITE } from "./config";
import { createD1Database } from "./db";
import { accountsClient, authSecret } from "./secrets";

/** The Accounts Center says who you are. */
export const createAuth = () =>
  betterAuth({
    ...studioAuth({
      db: createD1Database(),
      schema,
      secret: authSecret,
      site: SITE,
      accounts: { ...accountsClient, uses: { files: BOITES_SITE } },
    }),
    account: {
      // The permission for the files in Boites lasts, so a copy of the database
      // must not be enough to use it.
      encryptOAuthTokens: true,
      accountLinking: accountsLinking,
    },
  });

/** Who is asking this app. */
export const identity = studioIdentity(createAuth);
