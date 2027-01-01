import { studioSite } from "@shikanime-studio/design/apps";
import { developmentSite } from "@shikanime-studio/design/ports";
import { siteConfig } from "@shikanime-studio/sdk/site";
import { Settings } from "@shikanime-studio/std";
import { Config, Effect } from "effect";
import { pagePolicy } from "./policy";

const setting = Settings.from(import.meta.env);
const siteOf = (...site: Parameters<typeof siteConfig>) =>
  Effect.runSync(setting(siteConfig(...site)));

export const SITE = siteOf("accounts", "VITE_SITE");

/** What the pages follow. */
export const PAGE_POLICY = Effect.runSync(
  Settings.decided(import.meta.env)(pagePolicy),
);

/** Where the projects are that people share. */
export const FADE_SITE = siteOf("fade", "VITE_FADE_SITE");

/** Where files are sent from, and drives are. */
export const TRANSFERT_SITE = siteOf("transfert", "VITE_TRANSFERT_SITE");

// Workers builds do not inject Vite variables, so the client is written here.
export const GOOGLE_CLIENT_ID = Effect.runSync(
  setting(
    Config.String("VITE_PUBLIC_GOOGLE_CLIENT_ID").pipe(
      Config.withDefault(
        "822479462122-o330keuviu3urhc4mvfq7k64oo9doser.apps.googleusercontent.com",
      ),
    ),
  ),
);

/** The studio's own site, which people come back to after signing in. */
export const STUDIO_SITE = import.meta.env.DEV
  ? developmentSite("www")
  : studioSite.href;
