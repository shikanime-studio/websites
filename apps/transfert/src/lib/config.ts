import { siteConfig } from "@shikanime-studio/sdk/site";
import { Settings } from "@shikanime-studio/std";
import { Effect } from "effect";
import { pagePolicy } from "./policy";

const setting = Settings.from(import.meta.env);
const siteOf = (...site: Parameters<typeof siteConfig>) =>
  Effect.runSync(setting(siteConfig(...site)));

/** What the pages follow. */
export const PAGE_POLICY = Effect.runSync(
  Settings.decided(import.meta.env)(pagePolicy),
);

export const SITE = siteOf("transfert", "VITE_SITE");

export const ACCOUNTS_SITE = siteOf("accounts", "VITE_ACCOUNTS_SITE");

/** Where people keep the files that they can pick from. */
export const BOITES_SITE = siteOf("boites", "VITE_BOITES_SITE");

/** Fade takes in the photos behind a link from its own site. */
export const FADE_SITE = siteOf("fade", "VITE_FADE_SITE");
