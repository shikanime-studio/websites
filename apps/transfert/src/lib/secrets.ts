import { Settings } from "@shikanime-studio/std";
import { env } from "cloudflare:workers";
import { Config } from "effect";
import { ACCOUNTS_SITE } from "./config";

const setting = Settings.from(env);

/** Signs the sessions of this app. */
export const authSecret = setting(Config.Redacted("BETTER_AUTH_SECRET"));

/** Transfert, as Accounts knows it. */
export const accountsClient = {
  accountsSite: ACCOUNTS_SITE,
  clientId: "transfert",
  clientSecret: setting(Config.Redacted("ACCOUNTS_CLIENT_SECRET")),
};
