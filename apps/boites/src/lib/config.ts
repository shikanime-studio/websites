import { siteOf } from "@shikanime-studio/sdk/site";

export const SITE = siteOf("boites", import.meta.env.VITE_SITE);

export const ACCOUNTS_SITE = siteOf(
  "accounts",
  import.meta.env.VITE_ACCOUNTS_SITE,
);

/** The pages that ask from the browser: its own, and those of the apps. */
export const PAGES = [
  SITE,
  siteOf("fade", import.meta.env.VITE_FADE_SITE),
  siteOf("sorties", import.meta.env.VITE_SORTIES_SITE),
  siteOf("transfert", import.meta.env.VITE_TRANSFERT_SITE),
];
