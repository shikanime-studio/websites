import { siteOf } from "@shikanime-studio/sdk/site";

export const SITE = siteOf("transfert", import.meta.env.VITE_SITE);

export const ACCOUNTS_SITE = siteOf(
  "accounts",
  import.meta.env.VITE_ACCOUNTS_SITE,
);

/** Sorties works on the folders of projects from its own site. */
export const SORTIES_SITE = siteOf(
  "sorties",
  import.meta.env.VITE_SORTIES_SITE,
);

/** Fade works on the files of the drive from its own site. */
export const FADE_SITE = siteOf("fade", import.meta.env.VITE_FADE_SITE);

/** The end-to-end tests stand in for Google here. */
export const GOOGLE_API =
  (import.meta.env.DEV && import.meta.env.VITE_GOOGLE_API) ||
  "https://www.googleapis.com";
