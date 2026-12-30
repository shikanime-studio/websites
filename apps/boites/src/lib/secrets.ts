import { Settings } from "@shikanime-studio/std";
import { env } from "cloudflare:workers";
import { Config } from "effect";
import { ACCOUNTS_SITE } from "./config";

const setting = Settings.from(env);

/** Signs the sessions of this app. */
export const authSecret = setting(Config.Redacted("BETTER_AUTH_SECRET"));

/** Boites, as Accounts knows it. */
export const accountsClient = {
  accountsSite: ACCOUNTS_SITE,
  clientId: "boites",
  clientSecret: setting(Config.Redacted("ACCOUNTS_CLIENT_SECRET")),
};

/** Boites as Google knows it, where that was set up. */
export const googleClient = setting(
  Config.option(
    Config.all({
      clientId: Config.NonEmptyString("GOOGLE_CLIENT_ID"),
      clientSecret: Config.Redacted("GOOGLE_CLIENT_SECRET"),
    }),
  ),
);
