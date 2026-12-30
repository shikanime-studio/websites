import { newsTeller } from "@shikanime-studio/foundation/news/teller";
import { waitUntil } from "cloudflare:workers";
import { accounts } from "../../schema";
import { createD1Database } from "../db";
import { accountsClient } from "../secrets";
import { telemetry } from "../telemetry";

/** Tells people something in the bell of every app, by their ids here. */
export const tell = newsTeller({
  accounts: accountsClient,
  connect: createD1Database,
  table: accounts,
  telemetry,
  waitUntil,
});
