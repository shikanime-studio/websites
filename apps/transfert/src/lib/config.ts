import { siteConfig } from "@shikanime-studio/sdk/site";
import { Settings } from "@shikanime-studio/std";
import { Config, Effect } from "effect";

const setting = Settings.from(import.meta.env);
const siteOf = (...site: Parameters<typeof siteConfig>) =>
  Effect.runSync(setting(siteConfig(...site)));

export const SITE = siteOf("transfert", "VITE_SITE");

export const ACCOUNTS_SITE = siteOf("accounts", "VITE_ACCOUNTS_SITE");

/** Where people keep the files that they can pick from. */
export const BOITES_SITE = siteOf("boites", "VITE_BOITES_SITE");

/** Sorties works on the folders of projects from its own site. */
export const SORTIES_SITE = siteOf("sorties", "VITE_SORTIES_SITE");

/** Fade works on the files of the drive from its own site. */
export const FADE_SITE = siteOf("fade", "VITE_FADE_SITE");

const google = "https://www.googleapis.com";

/** The end-to-end tests stand in for Google here. */
export const GOOGLE_API = import.meta.env.DEV
  ? Effect.runSync(
      setting(
        Config.String("VITE_GOOGLE_API").pipe(Config.withDefault(google)),
      ),
    )
  : google;
