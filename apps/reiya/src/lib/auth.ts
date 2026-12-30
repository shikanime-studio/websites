import {
  studioAuth,
  studioIdentity,
} from "@shikanime-studio/foundation/auth/server";
import { betterAuth } from "better-auth";
import * as schema from "../schema";
import { SITE } from "./config";
import { createD1Database } from "./db";
import { accountsClient, authSecret } from "./secrets";

export function createAuth() {
  return betterAuth({
    ...studioAuth({
      db: createD1Database(),
      schema,
      secret: authSecret,
      site: SITE,
      accounts: accountsClient,
    }),
  });
}

/** Who is asking this app. */
export const identity = studioIdentity(createAuth);
