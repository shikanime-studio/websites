import type { SubjectApp } from "@shikanime-studio/sdk/subjects";
import { siteConfig } from "@shikanime-studio/sdk/site";
import { Settings } from "@shikanime-studio/std";
import { Config, Effect } from "effect";
import { livePolicy, pagePolicy } from "./policy";

const setting = Settings.from(import.meta.env);
const siteOf = (...site: Parameters<typeof siteConfig>) =>
  Effect.runSync(setting(siteConfig(...site)));

export const SITE = siteOf("sorties", "VITE_SITE");

export const ACCOUNTS_SITE = siteOf("accounts", "VITE_ACCOUNTS_SITE");

/** Where someone can show a sortie on their page of links. */
export const LINKS_SITE = siteOf("links", "VITE_LINKS_SITE");

export const TRANSFERT_SITE = siteOf("transfert", "VITE_TRANSFERT_SITE");

const decided = Settings.decided(import.meta.env);

/** What the pages follow. */
export const PAGE_POLICY = Effect.runSync(decided(pagePolicy));

/** The times of live positions. */
export const LIVE_POLICY = Effect.runSync(decided(livePolicy));

/** The apps with things that a sortie can be about. */
export const SUBJECT_SITES: Readonly<Record<SubjectApp, string>> = {
  reiya: siteOf("reiya", "VITE_REIYA_SITE"),
};

export const GOOGLE_CLIENT_ID = Effect.runSync(
  setting(
    Config.String("VITE_PUBLIC_GOOGLE_CLIENT_ID").pipe(
      Config.withDefault(
        "822479462122-ljet576v96iqgknrm813cf2qpg65sbiv.apps.googleusercontent.com",
      ),
    ),
  ),
);

/**
 * Google gives this key to every browser, so it is no secret. In the Google
 * console, it only works on the address of Sorties. Without it there is no map,
 * and a place is found by its name.
 */
export const GOOGLE_MAPS_KEY = Effect.runSync(
  setting(
    Config.String("VITE_PUBLIC_GOOGLE_MAPS_KEY").pipe(Config.withDefault("")),
  ),
);

/** What Google's map is opened with. */
export const MAP_OPTIONS = {
  key: GOOGLE_MAPS_KEY,
  closeZoom: PAGE_POLICY.closeZoom,
};

const google = "https://www.googleapis.com";

/** The end-to-end tests stand in for Google here. */
export const GOOGLE_API = import.meta.env.DEV
  ? Effect.runSync(
      setting(
        Config.String("VITE_GOOGLE_API").pipe(Config.withDefault(google)),
      ),
    )
  : google;
