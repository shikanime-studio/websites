import { newsTeller } from "@shikanime-studio/foundation/news/teller";
import { openDatabase, waitUntil } from "../../platform";
import { accounts } from "../../schema";
import { accountsClient } from "../secrets";
import { telemetry } from "../telemetry";

/** Tells people something in the bell of every app, by their ids here. */
export const tell = newsTeller({
  accounts: accountsClient,
  connect: openDatabase,
  table: accounts,
  telemetry,
  waitUntil,
});
