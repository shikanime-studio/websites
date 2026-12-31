import { siteConfig } from "@shikanime-studio/sdk/site";
import { Settings } from "@shikanime-studio/std";
import { GoogleSite } from "@shikanime-studio/vfs/google";
import { Config, Effect } from "effect";
import { pagePolicy } from "./policy";

const setting = Settings.from(import.meta.env);
const siteOf = (...site: Parameters<typeof siteConfig>) =>
  Effect.runSync(setting(siteConfig(...site)));

export const SITE = siteOf("boites", "VITE_SITE");

export const ACCOUNTS_SITE = siteOf("accounts", "VITE_ACCOUNTS_SITE");

/** What the pages follow. The Worker is of the same build, and has it too. */
export const PAGE_POLICY = Effect.runSync(
  Settings.decided(import.meta.env)(pagePolicy),
);

/** The browser tests stand in for Google here. */
export const GOOGLE_API = import.meta.env.DEV
  ? Effect.runSync(
      setting(
        Config.String("VITE_GOOGLE_API").pipe(Config.withDefault(GoogleSite)),
      ),
    )
  : GoogleSite;

/** The pages that ask from the browser: its own, and those of the apps. */
export const PAGES = [
  SITE,
  siteOf("fade", "VITE_FADE_SITE"),
  siteOf("sorties", "VITE_SORTIES_SITE"),
  siteOf("transfert", "VITE_TRANSFERT_SITE"),
];
