import {
  studioAuth,
  studioIdentity,
} from "@shikanime-studio/foundation/auth/server";
import { betterAuth } from "better-auth";
import { env } from "cloudflare:workers";
import * as schema from "../schema";
import { ACCOUNTS_SITE, SITE } from "./config";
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
        clientId: "boites",
        clientSecret: env.ACCOUNTS_CLIENT_SECRET,
      },
    }),
  );

/** Who is asking this app. */
export const identity = studioIdentity(createAuth);
