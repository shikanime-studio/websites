import { siteOf } from "@shikanime-studio/app/site";

export const SITE = siteOf("transfert", import.meta.env.VITE_SITE);

export const ACCOUNTS_SITE = siteOf(
  "accounts",
  import.meta.env.VITE_ACCOUNTS_SITE,
);

/** Fade works on the files of the drive from its own site. */
export const FADE_SITE = siteOf("fade", import.meta.env.VITE_FADE_SITE);
