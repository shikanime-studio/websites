import { siteConfig } from "@shikanime-studio/sdk/site";
import { Settings } from "@shikanime-studio/std";
import { Config, Effect } from "effect";

const setting = Settings.from(import.meta.env);
const siteOf = (...site: Parameters<typeof siteConfig>) =>
  Effect.runSync(setting(siteConfig(...site)));

export const SITE = siteOf("fade", "VITE_SITE");

export const ACCOUNTS_SITE = siteOf("accounts", "VITE_ACCOUNTS_SITE");

/** Where photos are sent, and where the folders of shared projects are. */
export const TRANSFERT_SITE = siteOf("transfert", "VITE_TRANSFERT_SITE");

/** Where people keep their files. */
export const BOITES_SITE = siteOf("boites", "VITE_BOITES_SITE");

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
