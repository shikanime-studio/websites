import { Settings } from "@shikanime-studio/std";
import { env } from "cloudflare:workers";
import { Config } from "effect";
import { ACCOUNTS_SITE } from "./config";

const setting = Settings.from(env);

/** Signs the sessions of this app. */
export const authSecret = setting(Config.Redacted("BETTER_AUTH_SECRET"));

/** Sorties, as Accounts knows it. */
export const accountsClient = {
  accountsSite: ACCOUNTS_SITE,
  clientId: "sorties",
  clientSecret: setting(Config.Redacted("ACCOUNTS_CLIENT_SECRET")),
};

/** Of the studio's client of Google, which reads a calendar. */
export const googleSecret = setting(Config.Redacted("GOOGLE_CLIENT_SECRET"));
