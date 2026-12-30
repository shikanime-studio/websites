import {
  studioAuth,
  studioIdentity,
} from "@shikanime-studio/foundation/auth/server";
import { betterAuth } from "better-auth";
import { env } from "cloudflare:workers";
import * as schema from "../schema";
import { ACCOUNTS_SITE, SITE, TRANSFERT_SITE } from "./config";
import { createD1Database } from "./db";

/** The Accounts Center says who you are. */
export const createAuth = () =>
  betterAuth(
    studioAuth({
      db: createD1Database(),
      schema,
      secret: env.BETTER_AUTH_SECRET,
      site: SITE,
      accounts: {
        accountsSite: ACCOUNTS_SITE,
        clientId: "fade",
        clientSecret: env.ACCOUNTS_CLIENT_SECRET,
        uses: { transfert: TRANSFERT_SITE },
      },
    }),
  );

/** Who is asking this app. */
export const identity = studioIdentity(createAuth);
