import {
  studioAuth,
  studioIdentity,
} from "@shikanime-studio/foundation/auth/server";
import { betterAuth } from "better-auth";
import * as schema from "../schema";
import { BOITES_SITE, SITE, SORTIES_SITE } from "./config";
import { createD1Database } from "./db";
import { accountsClient, authSecret } from "./secrets";

/** The Accounts Center says who you are. */
export const createAuth = () =>
  betterAuth(
    studioAuth({
      db: createD1Database(),
      schema,
      secret: authSecret,
      site: SITE,
      accounts: {
        ...accountsClient,
        uses: { files: BOITES_SITE, "sorties-files": SORTIES_SITE },
      },
    }),
  );

/** Who is asking this app. */
export const identity = studioIdentity(createAuth);
