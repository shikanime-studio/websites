import { newsTeller } from "@shikanime-studio/foundation/news/teller";
import { env, waitUntil } from "cloudflare:workers";
import { accounts } from "../../schema";
import { ACCOUNTS_SITE } from "../config";
import { createD1Database } from "../db";
import { telemetry } from "../telemetry";

/** Tells people something in the bell of every app, by their ids here. */
export const tell = newsTeller({
  accounts: {
    accountsSite: ACCOUNTS_SITE,
    clientId: "sorties",
    clientSecret: env.ACCOUNTS_CLIENT_SECRET,
  },
  connect: createD1Database,
  table: accounts,
  telemetry,
  waitUntil,
});
