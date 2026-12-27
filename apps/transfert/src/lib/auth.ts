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
import { ACCOUNTS_SITE, SITE } from "./config";

export function createAuth(db: DrizzleD1Database<typeof schema>) {
  return betterAuth({
    ...studioAuth({ db, schema, secret: env.BETTER_AUTH_SECRET, site: SITE }),
    ...testSignIn,
    account: { accountLinking: accountsLinking },
    plugins: [
      authWords(),
      accountsSignIn({
        accountsSite: ACCOUNTS_SITE,
        clientId: "transfert",
        clientSecret: env.ACCOUNTS_CLIENT_SECRET,
      }),
    ],
  });
}
