import { siteOf } from "@shikanime-studio/app/site";

export const SITE = siteOf("reiya", import.meta.env.VITE_SITE);

export const ACCOUNTS_SITE = siteOf(
  "accounts",
  import.meta.env.VITE_ACCOUNTS_SITE,
);
