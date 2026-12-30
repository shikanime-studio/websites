import { siteOf } from "@shikanime-studio/sdk/site";

export const SITE = siteOf("reiya", import.meta.env.VITE_SITE);

export const ACCOUNTS_SITE = siteOf(
  "accounts",
  import.meta.env.VITE_ACCOUNTS_SITE,
);

export const SORTIES_SITE = siteOf(
  "sorties",
  import.meta.env.VITE_SORTIES_SITE,
);
