import {
  studioAuth,
  studioIdentity,
} from "@shikanime-studio/foundation/auth/server";
import { betterAuth } from "better-auth";
import { openDatabase } from "../platform";
import * as schema from "../schema";
import { SITE, SORTIES_SITE } from "./config";
import { accountsClient, authSecret } from "./secrets";

export function createAuth() {
  return betterAuth({
    ...studioAuth({
      db: openDatabase(),
      schema,
      secret: authSecret,
      site: SITE,
      accounts: {
        ...accountsClient,
        uses: { sorties: SORTIES_SITE, "sorties-plan": SORTIES_SITE },
      },
    }),
  });
}

/** Who is asking this app. */
export const identity = studioIdentity(createAuth);
