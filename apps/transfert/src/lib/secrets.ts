import { Settings } from "@shikanime-studio/std";
import { env } from "cloudflare:workers";
import { Config, Redacted } from "effect";
import { ACCOUNTS_SITE } from "./config";
import { ownersIn } from "./drive/drive-owner";

const setting = Settings.from(env);

/** Signs the sessions of this app. */
export const authSecret = setting(Config.Redacted("BETTER_AUTH_SECRET"));

/** Transfert, as Accounts knows it. */
export const accountsClient = {
  accountsSite: ACCOUNTS_SITE,
  clientId: "transfert",
  clientSecret: setting(Config.Redacted("ACCOUNTS_CLIENT_SECRET")),
};

/** Transfert as Google knows it, where that was set up. */
export const googleClient = setting(
  Config.option(
    Config.all({
      clientId: Config.NonEmptyString("GOOGLE_CLIENT_ID"),
      clientSecret: Config.Redacted("GOOGLE_CLIENT_SECRET"),
    }),
  ),
);

/** Who has room in the studio's own storage: a secret, as the code is public. */
export const driveOwners = setting(
  Config.Redacted("DRIVE_OWNERS").pipe(
    Config.map((listed) => ownersIn(Redacted.value(listed))),
    Config.withDefault(ownersIn("")),
  ),
);
