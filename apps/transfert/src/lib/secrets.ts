import { Settings } from "@shikanime-studio/std";
import { Config } from "effect";
import { told } from "../platform";
import { ACCOUNTS_SITE } from "./config";

const setting = Settings.from(told);

/** Signs the sessions of this app. */
export const authSecret = setting(Config.Redacted("BETTER_AUTH_SECRET"));

/** Transfert, as Accounts knows it. */
export const accountsClient = {
  accountsSite: ACCOUNTS_SITE,
  clientId: "transfert",
  clientSecret: setting(Config.Redacted("ACCOUNTS_CLIENT_SECRET")),
};
