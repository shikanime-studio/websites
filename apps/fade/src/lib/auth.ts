import {
  studioAuth,
  studioIdentity,
} from "@shikanime-studio/foundation/auth/server";
import { betterAuth } from "better-auth";
import { openDatabase } from "../platform";
import * as schema from "../schema";
import { BOITES_SITE, SITE, SORTIES_SITE, TRANSFERT_SITE } from "./config";
import { accountsClient, authSecret } from "./secrets";

/** The Accounts Center says who you are. */
export const createAuth = () =>
  betterAuth(
    studioAuth({
      db: openDatabase(),
      schema,
      secret: authSecret,
      site: SITE,
      accounts: {
        ...accountsClient,
        uses: {
          files: BOITES_SITE,
          "sorties-files": SORTIES_SITE,
          "sorties-plan": SORTIES_SITE,
          transfert: TRANSFERT_SITE,
        },
      },
    }),
  );

/** Who is asking this app. */
export const identity = studioIdentity(createAuth);
