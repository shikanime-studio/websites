import { siteConfig } from "@shikanime-studio/sdk/site";
import { Settings } from "@shikanime-studio/std";
import { Config, Effect } from "effect";

const setting = Settings.from(import.meta.env);
const siteOf = (...site: Parameters<typeof siteConfig>) =>
  Effect.runSync(setting(siteConfig(...site)));

export const SITE = siteOf("fade", "VITE_SITE");

export const ACCOUNTS_SITE = siteOf("accounts", "VITE_ACCOUNTS_SITE");

/** The studio's drive, and the page that shows it. */
export const TRANSFERT_SITE = siteOf("transfert", "VITE_TRANSFERT_SITE");

/**
 * Whether Fade offers Google Drive. It is off: without it nobody sees Google
 * Drive, and nothing is loaded from Google.
 */
export const HAS_GOOGLE_DRIVE = Effect.runSync(
  setting(Config.Boolean("VITE_GOOGLE_DRIVE").pipe(Config.withDefault(false))),
);

/** The studio's client of Google, which Accounts signs people in with. */
export const GOOGLE_CLIENT_ID = Effect.runSync(
  setting(
    Config.String("VITE_PUBLIC_GOOGLE_CLIENT_ID").pipe(
      Config.withDefault(
        "822479462122-o330keuviu3urhc4mvfq7k64oo9doser.apps.googleusercontent.com",
      ),
    ),
  ),
);

/** Where Mixpanel is told what people do, once they agreed. */
export const MEASURING = Effect.runSync(
  setting(
    Config.all({
      host: Config.String("VITE_MIXPANEL_API_HOST").pipe(
        Config.withDefault(undefined),
      ),
      token: Config.String("VITE_MIXPANEL_TOKEN").pipe(
        Config.withDefault(undefined),
      ),
    }),
  ),
);
