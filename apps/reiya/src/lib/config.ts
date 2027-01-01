import { siteConfig } from "@shikanime-studio/sdk/site";
import { Settings } from "@shikanime-studio/std";
import { Effect } from "effect";
import { pagePolicy } from "./policy";

const setting = Settings.from(import.meta.env);
const siteOf = (...site: Parameters<typeof siteConfig>) =>
  Effect.runSync(setting(siteConfig(...site)));

export const SITE = siteOf("reiya", "VITE_SITE");

/** What the pages follow. */
export const PAGE_POLICY = Effect.runSync(
  Settings.decided(import.meta.env)(pagePolicy),
);

export const ACCOUNTS_SITE = siteOf("accounts", "VITE_ACCOUNTS_SITE");

export const SORTIES_SITE = siteOf("sorties", "VITE_SORTIES_SITE");
