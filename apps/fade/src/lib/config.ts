import { siteConfig } from "@shikanime-studio/sdk/site";
import { Settings } from "@shikanime-studio/std";
import { Config, Effect } from "effect";
import { pagePolicy } from "./policy";

const setting = Settings.from(import.meta.env);
const siteOf = (...site: Parameters<typeof siteConfig>) =>
  Effect.runSync(setting(siteConfig(...site)));

export const SITE = siteOf("fade", "VITE_SITE");

export const ACCOUNTS_SITE = siteOf("accounts", "VITE_ACCOUNTS_SITE");

/** Where photos are sent with a link. */
export const TRANSFERT_SITE = siteOf("transfert", "VITE_TRANSFERT_SITE");

/** Where people keep their files. */
export const BOITES_SITE = siteOf("boites", "VITE_BOITES_SITE");

/** Where people plan what they do together, and get its photos. */
export const SORTIES_SITE = siteOf("sorties", "VITE_SORTIES_SITE");

/** What Fade decides for its pages, as it was told when it was built. */
export const PAGE_POLICY = Effect.runSync(
  Settings.decided(import.meta.env)(pagePolicy),
);

/**
 * What Google's map is opened with. Google gives the key to every browser, and
 * takes it only from the address of Fade. Without it there is no map, and a
 * link leads to Google Maps.
 */
export const MAP_OPTIONS = {
  key: Effect.runSync(
    setting(
      Config.String("VITE_PUBLIC_GOOGLE_MAPS_KEY").pipe(Config.withDefault("")),
    ),
  ),
  closeZoom: PAGE_POLICY.map.closeZoom,
};
