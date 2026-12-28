import { siteOf } from "@shikanime-studio/app/site";

export const SITE = siteOf("sorties", import.meta.env.VITE_SITE);

export const ACCOUNTS_SITE = siteOf(
  "accounts",
  import.meta.env.VITE_ACCOUNTS_SITE,
);

export const TRANSFERT_SITE = siteOf(
  "transfert",
  import.meta.env.VITE_TRANSFERT_SITE,
);

export const REIYA_SITE = siteOf("reiya", import.meta.env.VITE_REIYA_SITE);

export const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_PUBLIC_GOOGLE_CLIENT_ID ??
  "822479462122-ljet576v96iqgknrm813cf2qpg65sbiv.apps.googleusercontent.com";

/** The end-to-end tests stand in for Google here. */
export const GOOGLE_API =
  (import.meta.env.DEV && import.meta.env.VITE_GOOGLE_API) ||
  "https://www.googleapis.com";
